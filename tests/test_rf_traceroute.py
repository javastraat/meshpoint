"""Meshtastic traceroute from the dashboard (TODO 52, upstream feat/v0.8.1 #170).

Ported from upstream's tests/test_rf_traceroute.py into unittest (the Pis have
no pytest); the HAL is a Mock, our send path calls wrapper.send directly.
Run on a Pi: sudo venv/bin/python -m unittest -v tests.test_rf_traceroute
"""

from __future__ import annotations

import base64
import os
import tempfile
import unittest
from unittest.mock import AsyncMock, Mock

from src.config import TransmitConfig
from src.decode.crypto_service import CryptoService
from src.decode.meshtastic_decoder import MeshtasticDecoder
from src.models.packet import Packet, PacketType, Protocol
from src.transmit.meshtastic_inbound_handler import MeshtasticInboundHandler
from src.transmit.tx_service import TxService

OUR_NODE = 0x12345678


def _service() -> TxService:
    crypto = CryptoService()
    crypto.add_channel_key("broken", "abc")                                   # channel 1: unusable PSK
    crypto.add_channel_key("private", base64.b64encode(bytes(range(16))).decode())   # channel 2
    svc = TxService(
        wrapper=Mock(), crypto=crypto,
        transmit_config=TransmitConfig(enabled=True, node_id=OUR_NODE),
        primary_channel_name="LongFast", persist_derived_node_id=False,
    )
    svc._get_airtime = AsyncMock(return_value=100)
    svc._wrapper.send = Mock(return_value=0)
    return svc


def _sent_frame(svc: TxService) -> bytes:
    hal_packet = svc._wrapper.send.call_args.args[0]
    return bytes(hal_packet.payload[:hal_packet.size])


class TestTracerouteRequest(unittest.IsolatedAsyncioTestCase):
    async def test_round_trip_on_the_selected_channel(self) -> None:
        from meshtastic.protobuf import mesh_pb2

        for channel in (0, 2):
            with self.subTest(channel=channel):
                svc = _service()
                result = await svc.send_traceroute("!abcdef01", channel=channel, hop_limit=5)
                self.assertTrue(result.success, result.error)
                frame = _sent_frame(svc)
                decoded = MeshtasticDecoder(svc._crypto).decode(frame)
                self.assertTrue(decoded.decrypted)
                self.assertEqual(decoded.packet_type, PacketType.TRACEROUTE)
                self.assertEqual(decoded.destination_id, "abcdef01")
                self.assertEqual((decoded.hop_limit, decoded.hop_start), (5, 5))
                self.assertEqual(decoded.channel_hash, svc._resolve_channel(channel)[0])
                self.assertTrue(decoded.want_ack)
                inner = mesh_pb2.Data()
                inner.ParseFromString(svc._crypto.decrypt_meshtastic(
                    frame[16:], int(result.packet_id, 16), svc.source_node_id,
                    key=svc._resolve_channel(channel)[1]))
                self.assertTrue(inner.want_response)
                if channel:   # a private channel: the default key cannot read it
                    self.assertFalse(MeshtasticDecoder(CryptoService()).decode(frame).decrypted)

    async def test_invalid_requests_never_transmit(self) -> None:
        for kwargs in ({"channel": 1}, {"channel": 3}, {"channel": -1}, {"channel": 8},
                       {"hop_limit": -1}, {"hop_limit": 8},
                       {"destination": "broadcast"}, {"destination": f"{OUR_NODE:08x}"},
                       {"destination": "invalid"}):
            with self.subTest(**kwargs):
                svc = _service()
                result = await svc.send_traceroute(**{"destination": "abcdef01", **kwargs})
                self.assertFalse(result.success)
                svc._wrapper.send.assert_not_called()

    async def test_unavailable_tx_path_never_transmits(self) -> None:
        for mode in ("disabled", "no_wrapper", "no_key"):
            with self.subTest(mode=mode):
                svc = _service()
                send = svc._wrapper.send
                if mode == "disabled":
                    svc._config.enabled = False
                elif mode == "no_wrapper":
                    svc._wrapper = None
                else:
                    svc._crypto = CryptoService(default_key_b64="")
                self.assertFalse((await svc.send_traceroute("abcdef01")).success)
                send.assert_not_called()

    async def test_duty_cycle_budget_blocks_the_probe(self) -> None:
        svc = _service()
        svc._duty = Mock()
        svc._duty.check_budget.return_value = False
        result = await svc.send_traceroute("abcdef01")
        self.assertFalse(result.success)
        self.assertIn("Duty cycle", result.error)
        svc._wrapper.send.assert_not_called()

    async def test_radio_failure_is_reported(self) -> None:
        svc = _service()
        svc._wrapper.send.return_value = -1
        self.assertFalse((await svc.send_traceroute("abcdef01")).success)

    def test_status_flag_follows_the_tx_path(self) -> None:
        svc = _service()
        self.assertTrue(svc.traceroute_enabled)
        svc._config.enabled = False
        self.assertFalse(svc.traceroute_enabled)


class TestTracerouteReplies(unittest.IsolatedAsyncioTestCase):
    async def test_a_reply_to_us_is_not_answered(self) -> None:
        # Before: every traceroute reply addressed to us got "answered" with another reply.
        svc = _service()
        svc.send_traceroute_reply = AsyncMock()
        packet = Packet(packet_id="00000001", protocol=Protocol.MESHTASTIC, packet_type=PacketType.TRACEROUTE,
                        source_id="abcdef01", destination_id=f"{OUR_NODE:08x}", decrypted=True,
                        decoded_payload={"request_id": 123})
        await MeshtasticInboundHandler(svc, svc.source_node_id).handle(packet)
        svc.send_traceroute_reply.assert_not_awaited()

    async def test_a_request_to_us_is_still_answered(self) -> None:
        svc = _service()
        svc.send_traceroute_reply = AsyncMock(return_value=Mock(success=True, packet_id="00000009"))
        packet = Packet(packet_id="00000001", protocol=Protocol.MESHTASTIC, packet_type=PacketType.TRACEROUTE,
                        source_id="abcdef01", destination_id=f"{OUR_NODE:08x}", decrypted=True,
                        decoded_payload={"route": []})
        await MeshtasticInboundHandler(svc, svc.source_node_id).handle(packet)
        svc.send_traceroute_reply.assert_awaited_once()

    def test_our_reply_starts_with_an_empty_return_path(self) -> None:
        # Before: the requester was put in route_back, so it showed twice on the way back.
        original = Packet(packet_id="00000001", protocol=Protocol.MESHTASTIC, packet_type=PacketType.TRACEROUTE,
                          source_id="7d8b98a9", destination_id=f"{OUR_NODE:08x}", decrypted=True,
                          decoded_payload={"route": ["11223344"], "snr_towards": [16]})
        route, snr_towards, route_back, snr_back = TxService._build_traceroute_reply_data(original, 7.5)
        self.assertEqual((route, snr_towards), ([0x11223344], [16, 30]))
        self.assertEqual((route_back, snr_back), ([], []))

    def test_decoder_reports_the_return_path(self) -> None:
        from meshtastic.protobuf import mesh_pb2

        from src.decode.portnum_handlers import _decode_traceroute

        rd = mesh_pb2.RouteDiscovery(route=[0x11111111], route_back=[0x22222222], snr_back=[8])
        payload, ptype = _decode_traceroute(rd.SerializeToString())
        self.assertEqual(ptype, PacketType.TRACEROUTE)
        self.assertEqual((payload["route"], payload["route_back"]), (["11111111"], ["22222222"]))


class TestTracerouteHistory(unittest.IsolatedAsyncioTestCase):
    async def test_history_includes_transit_hops_and_each_packet_once(self) -> None:
        from src.storage.database import DatabaseManager
        from src.storage.packet_repository import PacketRepository

        with tempfile.TemporaryDirectory() as tmp:
            db = DatabaseManager(os.path.join(tmp, "packets.db"))
            await db.connect()
            try:
                repo = PacketRepository(db)
                packet = Packet(packet_id="00000002", protocol=Protocol.MESHTASTIC,
                                packet_type=PacketType.TRACEROUTE, source_id="abcdef01",
                                destination_id=f"{OUR_NODE:08x}", decrypted=True,
                                decoded_payload={"route": ["11111111"], "route_back": ["22222222"]})
                await repo.insert(packet)
                await repo.insert(packet)   # heard twice
                for node in ("abcdef01", f"{OUR_NODE:08x}", "11111111", "22222222"):
                    with self.subTest(node=node):
                        self.assertEqual(len(await repo.get_traceroutes_for_node(node)), 1)
                        self.assertEqual(await repo.get_traceroutes_for_node(node, offset=1), [])
                self.assertEqual(await repo.get_traceroutes_for_node("33333333"), [])
            finally:
                await db.disconnect()


class TestTracerouteApi(unittest.TestCase):
    def test_sending_needs_an_admin(self) -> None:
        from fastapi import FastAPI
        from fastapi.testclient import TestClient

        from src.api.routes.messages import router

        app = FastAPI()
        app.include_router(router)
        with TestClient(app) as client:
            self.assertIn(client.post("/api/messages/traceroute/abcdef01").status_code, (401, 403))

    def test_history_refuses_a_bad_node_id(self) -> None:
        from fastapi import FastAPI
        from fastapi.testclient import TestClient

        from src.api.routes import packets

        app = FastAPI()
        app.include_router(packets.router)
        packets.init_routes(Mock(get_traceroutes_for_node=AsyncMock(return_value=[])))
        with TestClient(app) as client:
            self.assertEqual(client.get("/api/packets/traceroutes/not-a-node").status_code, 400)
            self.assertEqual(client.get("/api/packets/traceroutes/!ABCDEF01").json(), [])


if __name__ == "__main__":
    unittest.main()
