"""REST API endpoints for mesh messaging.

Provides send, conversation list, conversation history, channel
messages, contacts, and TX status endpoints for the local dashboard.
"""

from __future__ import annotations

import logging
import time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from src.api.auth.dependencies import optional_auth, require_admin
from src.api.auth.jwt_session import ROLE_VIEWER, SessionClaims

from src.api.message_name_resolver import MessageNameResolver
from src.config import AppConfig
from src.storage.message_repository import (
    BROADCAST_NODE_MC,
    BROADCAST_NODE_MT,
    MessageRepository,
)
from src.storage.packet_repository import PacketRepository
from src.transmit.meshcore_tx_client import MeshCoreTxClient
from src.transmit.tx_service import PRESET_DISPLAY_NAMES, TxService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/messages", tags=["messages"])

_tx_service: TxService | None = None
_message_repo: MessageRepository | None = None
_node_repo = None
_meshcore_tx: MeshCoreTxClient | None = None
_config: AppConfig | None = None
_name_resolver: MessageNameResolver | None = None


def init_routes(
    tx_service: TxService | None,
    message_repo: MessageRepository,
    node_repo,
    meshcore_tx: MeshCoreTxClient | None = None,
    config: AppConfig | None = None,
    packet_repo: PacketRepository | None = None,
) -> None:
    global _tx_service, _message_repo, _node_repo, _meshcore_tx, _config, _name_resolver
    _tx_service = tx_service
    _message_repo = message_repo
    _node_repo = node_repo
    _meshcore_tx = meshcore_tx
    _config = config
    _name_resolver = MessageNameResolver(node_repo, meshcore_tx, packet_repo)


class SendRequest(BaseModel):
    text: str
    destination: str = "broadcast"
    protocol: str = "meshtastic"
    channel: int = 0
    want_ack: bool = False
    # Set only for replies to a "keyed" conversation (see server.py's
    # on_text_packet): the remote side decrypts with our channel key
    # under a different channel name, so a reply must echo their raw
    # hash byte instead of one recomputed from our own channel name.
    echo_hash: Optional[int] = None


@router.post("/send")
async def send_message(
    req: SendRequest,
    _claims: SessionClaims = Depends(require_admin),
):
    if _tx_service is None:
        raise HTTPException(503, "Transmit service not available")
    if _message_repo is None:
        raise HTTPException(503, "Message storage not available")

    if not req.text.strip():
        raise HTTPException(400, "Message text cannot be empty")
    if len(req.text) > 228:
        raise HTTPException(400, "Message too long (max 228 bytes)")

    # Reticulum has its own send path (POST /api/reticulum/send, owned by
    # the reticulum plugin) -- the Messages page posts there directly for
    # protocol='reticulum' conversations, so nothing reaches here.

    result = await _tx_service.send_text(
        text=req.text,
        destination=req.destination,
        protocol=req.protocol,
        channel=req.channel,
        want_ack=req.want_ack,
        echo_hash=req.echo_hash,
    )

    node_id = _resolve_node_id(req.destination, req.protocol, req.channel, req.echo_hash)
    node_name = await _resolve_display_name(node_id, req.protocol)

    row_id = None
    feedback = {
        "heard_repeats": getattr(result, "heard_repeats", None),
        "status": getattr(result, "status", "sent") or "sent",
    }
    if result.success:
        row_id = await _message_repo.save_sent(
            text=req.text,
            node_id=node_id,
            node_name=node_name,
            protocol=req.protocol,
            channel=req.channel,
            packet_id=result.packet_id,
            status=feedback["status"],
            heard_repeats=feedback["heard_repeats"],
        )
        # MeshCore: link the saved row to the send's repeat/ACK tracking, so
        # later echoes/ACKs update it (src/transmit/meshcore_repeats.py).
        tracker = getattr(_tx_service, "meshcore_feedback", None)
        if req.protocol == "meshcore" and tracker is not None and row_id is not None:
            current = await tracker.bind(result.packet_id, row_id, node_id)
            if current is not None:
                feedback = current

    return {
        "success": result.success,
        "packet_id": result.packet_id,
        "protocol": result.protocol,
        "timestamp": result.timestamp,
        "airtime_ms": result.airtime_ms,
        "error": result.error,
        "id": row_id,
        **feedback,
    }


@router.post("/traceroute/{destination}")
async def send_traceroute(
    destination: str,
    channel: int = 0,
    hop_limit: Optional[int] = None,
    _claims: SessionClaims = Depends(require_admin),
):
    """Start a Meshtastic traceroute over our own radio (upstream c99248d6).
    Admin only: it transmits. The dashboard then polls for the reply."""
    if _tx_service is None:
        raise HTTPException(503, "Transmit service not available")
    result = await _tx_service.send_traceroute(destination, channel=channel, hop_limit=hop_limit)
    return {
        "success": result.success,
        "packet_id": result.packet_id,
        "error": result.error,
        "airtime_ms": result.airtime_ms,
        "source_id": f"{_tx_service.source_node_id:08x}",
        "channel_hash": _tx_service._resolve_channel(channel)[0] if result.success else None,
    }


@router.post("/advert")
async def send_meshcore_advert(
    flood: bool = False,
    _claims: SessionClaims = Depends(require_admin),
):
    """Broadcast a MeshCore advertisement from the USB companion.

    Independent of /send so it bypasses the empty-text validation
    and routes to the dedicated MeshCore advert path instead of
    the text-message TX pipeline.
    """
    if _meshcore_tx is None or not _meshcore_tx.connected:
        raise HTTPException(503, "MeshCore companion not connected")
    result = await _meshcore_tx.send_advert(flood=flood)
    if not result.success:
        logger.warning("Dashboard MeshCore advert failed: %s", result.error)
    return {
        "success": result.success,
        "error": result.error,
        "event_type": getattr(result, "event_type", None),
    }


@router.get("/conversations")
async def get_conversations(include_overheard: bool = False):
    if _message_repo is None:
        raise HTTPException(503, "Message storage not available")
    conversations = await _message_repo.get_conversations(include_overheard)
    return await _enrich_conversations([c.to_dict() for c in conversations])


@router.get("/conversation/{node_id:path}")
async def get_conversation(
    node_id: str, limit: int = 50, before: Optional[str] = None
):
    if _message_repo is None:
        raise HTTPException(503, "Message storage not available")
    messages = await _message_repo.get_conversation(node_id, limit, before)
    return await _enrich_messages([m.to_dict() for m in messages])


@router.post("/conversation/{node_id:path}/read")
async def mark_conversation_read(
    node_id: str,
    # Admin only like every other write here (upstream b91d994b): read state
    # is shared, so a viewer opening a chat must not clear it for everyone.
    _claims: SessionClaims = Depends(require_admin),
):
    if _message_repo is None:
        raise HTTPException(503, "Message storage not available")
    await _message_repo.mark_read(node_id)
    return {"status": "ok"}


@router.delete("/conversation/{node_id:path}")
async def delete_conversation(
    node_id: str,
    _claims: SessionClaims = Depends(require_admin),
):
    if _message_repo is None:
        raise HTTPException(503, "Message storage not available")
    deleted = await _message_repo.delete_conversation(node_id)
    return {"status": "ok", "deleted": deleted}


@router.delete("/all")
async def delete_all_messages(
    _claims: SessionClaims = Depends(require_admin),
):
    if _message_repo is None:
        raise HTTPException(503, "Message storage not available")
    deleted = await _message_repo.delete_all_messages()
    return {"status": "ok", "deleted": deleted}


@router.get("/channels")
async def get_channels(claims: Optional[SessionClaims] = Depends(optional_auth)):
    is_viewer = claims is not None and claims.role == ROLE_VIEWER
    private = set(_config.meshcore.private_channels) if _config else set()

    default_name = "LongFast"
    if _config:
        default_name = _config.meshtastic.primary_channel_name
        if not default_name:
            sf = _config.radio.spreading_factor
            bw = int(_config.radio.bandwidth_khz)
            default_name = PRESET_DISPLAY_NAMES.get((sf, bw), "Custom")

    channels = [
        {
            "protocol": "meshtastic",
            "channel": 0,
            "name": default_name,
            "node_id": f"{BROADCAST_NODE_MT}:0",
        }
    ]

    if _config:
        for i, (name, _key) in enumerate(
            _config.meshtastic.channel_keys.items(), start=1
        ):
            channels.append({
                "protocol": "meshtastic",
                "channel": i,
                "name": name,
                "node_id": f"{BROADCAST_NODE_MT}:{i}",
            })

    if _meshcore_tx and _meshcore_tx.connected:
        channels.append({
            "protocol": "meshcore",
            "channel": 0,
            "name": "Public",
            "node_id": f"{BROADCAST_NODE_MC}:0",
        })
        if _config:
            for i, (name, _key) in enumerate(
                _config.meshcore.channel_keys.items(), start=1
            ):
                if is_viewer and name in private:
                    continue
                channels.append({
                    "protocol": "meshcore",
                    "channel": i,
                    "name": name,
                    "node_id": f"{BROADCAST_NODE_MC}:{i}",
                })

    return channels


# How long a fetched MeshCore contact list stays good for, for the
# contact-picker endpoint below. get_contacts() is a live USB round trip
# to the physical companion (up to a 10s timeout) -- opening the "new
# conversation" picker used to call it fresh every single time, so
# clicking it more than once in this window (or a page that re-fetches
# on focus) could stack multiple ~10s round trips back to back, holding
# the serial command channel and racing an actual outgoing send into a
# "Send timed out" reconnect loop -- same bug class already fixed in
# message_name_resolver.py's per-message name lookups, just a different
# endpoint that fix never touched. Unlike that fix, this can't just read
# node_repo instead: sync_meshcore_contacts_to_nodes() only *updates*
# nodes rows that already exist, so a companion contact with no matching
# nodes row yet (e.g. paired but never heard as a real mesh packet) would
# silently vanish from the picker if this stopped calling the live bus
# at all. A short cache is the fix instead -- bounds it to roughly one
# round trip per picker-open instead of one per render.
_CONTACTS_CACHE_TTL_S = 10.0
_contacts_cache: list[dict] = []
_contacts_cache_at: float = 0.0


async def _cached_meshcore_contacts() -> list[dict]:
    global _contacts_cache, _contacts_cache_at
    now = time.monotonic()
    if now - _contacts_cache_at > _CONTACTS_CACHE_TTL_S:
        _contacts_cache = await _meshcore_tx.get_contacts()
        _contacts_cache_at = now
    return _contacts_cache


@router.get("/contacts")
async def get_contacts():
    contacts = []

    _synthetic = {"rf_log", "raw", "mc:channel", "unknown", ""}
    if _node_repo:
        all_nodes = await _node_repo.get_all()
        for node in all_nodes:
            n = node if isinstance(node, dict) else node.to_dict()
            nid = n.get("node_id", "")
            if nid in _synthetic or nid.startswith("mc:"):
                continue
            contacts.append({
                "node_id": nid,
                "name": n.get("long_name") or n.get("short_name") or nid,
                "protocol": n.get("protocol", "meshtastic"),
                "last_heard": n.get("last_heard", ""),
            })

    if _meshcore_tx and _meshcore_tx.connected:
        mc_contacts = await _cached_meshcore_contacts()
        for contact in mc_contacts:
            pk = contact.get("public_key", "")
            canonical = pk[:12].lower() if len(pk) >= 12 else pk.lower()
            name = contact.get("name", "")
            if not name or name.lower() == canonical:
                name = await _resolve_display_name(canonical, "meshcore") or canonical
            contacts.append({
                "node_id": canonical,
                "name": name,
                "protocol": "meshcore",
                "last_heard": "",
            })

    return contacts


@router.get("/status")
async def get_status():
    mt_status = {"enabled": False, "node_id": "", "traceroute_enabled": False}
    mc_status = {"enabled": False, "connected": False, "companion_name": ""}

    if _tx_service:
        mt_status["enabled"] = _tx_service.meshtastic_enabled
        mt_status["traceroute_enabled"] = _tx_service.traceroute_enabled
        mt_status["node_id"] = f"!{_tx_service.source_node_id:08x}"
        mc_status["enabled"] = _tx_service.meshcore_enabled

    if _meshcore_tx and _meshcore_tx.connected:
        mc_status["connected"] = True
        radio = await _meshcore_tx.get_radio_info()
        if radio:
            mc_status["companion_name"] = radio.name

    return {"meshtastic": mt_status, "meshcore": mc_status}


def _is_hex_only(s: str) -> bool:
    try:
        int(s, 16)
        return len(s) >= 6
    except ValueError:
        return False


def _resolve_node_id(
    destination: str, protocol: str, channel: int, echo_hash: Optional[int] = None
) -> str:
    dest_lower = destination.lower()
    if dest_lower in ("broadcast", "all", "0", "ffffffff", "ffff"):
        if echo_hash is not None:
            # Keep the sent message in the same "keyed" conversation
            # the user was replying to (see on_text_packet) rather
            # than filing it under the plain channel-index thread.
            return f"broadcast:{protocol}:keyed:{channel}:0x{echo_hash:02x}"
        return f"broadcast:{protocol}:{channel}"
    return destination


async def _resolve_display_name(
    node_id: str, protocol: str = "", fallback: str = ""
) -> str:
    if _name_resolver is None:
        return fallback
    return await _name_resolver.resolve(node_id, protocol, fallback)


async def _enrich_conversations(conversations: list[dict]) -> list[dict]:
    if _name_resolver is not None:
        conversations = [
            await _name_resolver.apply_to_conversation_dict(convo)
            for convo in conversations
        ]
    if _node_repo is not None:
        # Batched: one query for every conversation's capture_source
        # instead of one await per conversation (see
        # get_latest_capture_sources()'s own docstring for why the
        # N+1 form measurably slowed this page down).
        dm_ids = [
            convo.get("node_id", "")
            for convo in conversations
            if convo.get("node_id", "") and not convo["node_id"].startswith("broadcast:")
        ]
        broadcast_ids = [
            convo.get("node_id", "")
            for convo in conversations
            if convo.get("node_id", "").startswith("broadcast:")
        ]
        broadcast_protocols = sorted({
            convo.get("protocol", "")
            for convo in conversations
            if convo.get("node_id", "").startswith("broadcast:") and convo.get("protocol")
        })
        try:
            sources = await _node_repo.get_latest_capture_sources(dm_ids)
        except Exception:
            logger.debug("capture_source batch lookup failed", exc_info=True)
            sources = {}
        # Per-channel first (which radio heard this channel's latest
        # message); protocol-wide only as fallback for channels with no
        # received messages yet.
        try:
            channel_sources = await _node_repo.get_capture_sources_for_broadcasts(
                broadcast_ids
            )
        except Exception:
            logger.debug("per-channel capture_source lookup failed", exc_info=True)
            channel_sources = {}
        try:
            protocol_sources = await _node_repo.get_latest_capture_sources_by_protocol(
                broadcast_protocols
            )
        except Exception:
            logger.debug("capture_source-by-protocol lookup failed", exc_info=True)
            protocol_sources = {}
        for convo in conversations:
            node_id = convo.get("node_id", "")
            if node_id.startswith("broadcast:"):
                convo["capture_source"] = channel_sources.get(node_id) or (
                    protocol_sources.get(convo.get("protocol", ""))
                )
            else:
                convo["capture_source"] = sources.get(node_id)
    return conversations


async def _enrich_messages(messages: list[dict]) -> list[dict]:
    if _name_resolver is None or not messages:
        return messages
    return [
        await _name_resolver.apply_to_message_dict(msg)
        for msg in messages
    ]


@router.get("/{message_id}/heard-paths")
async def get_heard_paths(message_id: int):
    """Repeater paths behind a sent MeshCore message's "Heard N repeats"
    (upstream a451d1e2)."""
    if _message_repo is None:
        raise HTTPException(503, "Message storage not available")
    result = await _message_repo.get_heard_paths(message_id)
    if result is None:
        raise HTTPException(404, "Sent MeshCore message not found")
    return result
