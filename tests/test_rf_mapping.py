"""Explicit RF chain mapping and the IF channel a packet came in on (TODO 53).

Ported from upstream's tests/test_rf_mapping.py (feat/164-rf-mapping, #164) into
unittest (the Pis have no pytest). One deliberate difference: an unpinned IF8
keeps OUR rule (RF chain by frequency), upstream always uses chain 0.
Run on a Pi: sudo venv/bin/python -m unittest -v tests.test_rf_mapping
"""

from __future__ import annotations

import ctypes
import unittest
from unittest.mock import MagicMock

from src.capture.concentrator_source import ConcentratorCaptureSource
from src.hal.concentrator_config import ChannelConfig, ConcentratorChannelPlan
from src.hal.sx1302_types import LgwConfRxifS
from src.hal.sx1302_wrapper import STAT_CRC_OK, SX1302Wrapper


def configured_channels(plan):
    """(index, enabled, rf_chain, IF offset) for every lgw_rxif_setconf call."""
    wrapper = SX1302Wrapper()
    wrapper._lib = MagicMock()
    rows = []

    def record(index, pointer):
        conf = ctypes.cast(pointer, ctypes.POINTER(LgwConfRxifS)).contents
        rows.append((index, bool(conf.enable), conf.rf_chain, conf.freq_hz))
        return 0

    wrapper._lib.lgw_rxif_setconf.side_effect = record
    wrapper._configure_if_channels(plan)
    return rows


def legacy_rows(plan):
    """What our code configured before TODO 53: chain by frequency, IF8 too."""
    rows = []
    channels = list(enumerate(plan.multi_sf_channels[:8]))
    if plan.single_sf_channel:
        channels.append((8, plan.single_sf_channel))
    for index, ch in channels:
        chain = 0 if ch.frequency_hz <= plan.radio_0_freq_hz + 500_000 else 1
        center = (plan.radio_0_freq_hz, plan.radio_1_freq_hz)[chain]
        rows.append((index, ch.enabled, chain, ch.frequency_hz - center))
    return rows


class TestUnchangedPlans(unittest.TestCase):
    def test_region_presets_keep_their_mapping(self) -> None:
        for region in ("US", "EU_868", "ANZ", "IN", "KR", "SG_923"):
            with self.subTest(region=region):
                plan = ConcentratorChannelPlan.for_region(region)
                self.assertEqual(configured_channels(plan), legacy_rows(plan))
                hal = plan.to_hal_config()
                self.assertTrue(all("rf_chain" not in ch for ch in hal["multi_sf_channels"]))
                self.assertNotIn("rf_chain", hal["single_sf"])

    def test_plans_built_from_radio_config_keep_their_mapping(self) -> None:
        # The COTX's own setups: EU narrow at 869.525/869.618, a centred custom frequency, other SF/BW.
        for region, mhz, sf, bw in (("EU_868", 869.525, 11, 250.0), ("EU_868", 869.618, 8, 62.5),
                                    ("EU_868", 869.4625, 7, 125.0), ("US", 915.0, 11, 250.0),
                                    ("", 869.525, 11, 250.0)):
            with self.subTest(region=region, mhz=mhz, sf=sf, bw=bw):
                plan = ConcentratorChannelPlan.from_radio_config(region, mhz, sf, bw)
                self.assertEqual(configured_channels(plan), legacy_rows(plan))


class TestExplicitMapping(unittest.TestCase):
    def test_pinned_chain_uses_that_chains_centre(self) -> None:
        plan = ConcentratorChannelPlan(
            radio_0_freq_hz=869_525_000, radio_1_freq_hz=868_300_000,
            multi_sf_channels=[ChannelConfig(868_100_000, rf_chain=1)],
            single_sf_channel=ChannelConfig(868_400_000, 250, 11, rf_chain=1),
        )
        self.assertEqual(configured_channels(plan), [(0, True, 1, -200_000), (8, True, 1, 100_000)])
        self.assertEqual(plan.to_hal_config()["multi_sf_channels"][0]["rf_chain"], 1)
        self.assertEqual(plan.to_hal_config()["single_sf"]["rf_chain"], 1)

    def test_pinned_zero_overrides_the_frequency_rule(self) -> None:
        plan = ConcentratorChannelPlan(multi_sf_channels=[ChannelConfig(907_400_000, rf_chain=0)])
        self.assertEqual(configured_channels(plan), [(0, True, 0, 600_000)])

    def test_invalid_chain_is_refused_before_the_radio_is_touched(self) -> None:
        for chain in (-1, 2, 256, True, "1", 1.0):
            with self.subTest(chain=chain):
                plan = ConcentratorChannelPlan(multi_sf_channels=[ChannelConfig(906_800_000, rf_chain=chain)])
                wrapper = SX1302Wrapper()
                wrapper._lib = MagicMock()
                with self.assertRaisesRegex(ValueError, "rf_chain"):
                    wrapper.configure(plan)
                self.assertEqual(wrapper._lib.mock_calls, [])

    def test_service_channel_band_edges(self) -> None:
        for bw, limit in ((125, 737_500), (250, 675_000), (500, 550_000)):
            for sign in (-1, 1):
                with self.subTest(bw=bw, sign=sign):
                    ch = ChannelConfig(906_800_000 + sign * limit, bw, 11, rf_chain=0)
                    plan = ConcentratorChannelPlan(single_sf_channel=ch)
                    plan.validate_rf_mapping()
                    ch.frequency_hz += sign
                    with self.assertRaisesRegex(ValueError, "receive bandwidth"):
                        plan.validate_rf_mapping()

    def test_multi_sf_channel_must_be_125_khz(self) -> None:
        plan = ConcentratorChannelPlan(multi_sf_channels=[ChannelConfig(906_800_000, 250, rf_chain=0)])
        with self.assertRaisesRegex(ValueError, "bandwidth"):
            plan.validate_rf_mapping()

    def test_disabled_pinned_channel_needs_no_valid_frequency(self) -> None:
        ConcentratorChannelPlan(multi_sf_channels=[ChannelConfig(1, enabled=False, rf_chain=1)]).validate_rf_mapping()


class TestCaptureSource(unittest.IsolatedAsyncioTestCase):
    async def test_bad_mapping_does_not_load_or_reset_the_hardware(self) -> None:
        plan = ConcentratorChannelPlan(multi_sf_channels=[ChannelConfig(868_100_000, rf_chain=0)])
        source = ConcentratorCaptureSource(channel_plan=plan)
        source._wrapper = MagicMock()
        with self.assertRaises(ValueError):
            await source.start()
        self.assertEqual(source._wrapper.mock_calls, [])

    async def test_if_channel_travels_from_the_hal_to_the_capture(self) -> None:
        for if_chain in (0, 7, 8):
            with self.subTest(if_chain=if_chain):
                wrapper = SX1302Wrapper()
                wrapper._lib = MagicMock()
                wrapper._started = True

                def receive(_max, packets, if_chain=if_chain):
                    pkt = packets[0]
                    pkt.size = 4
                    pkt.payload[:4] = b"test"
                    pkt.status = STAT_CRC_OK
                    pkt.if_chain = if_chain
                    pkt.freq_hz = 906_875_000
                    pkt.datarate = 11
                    return 1

                wrapper._lib.lgw_receive.side_effect = receive
                source = ConcentratorCaptureSource()
                source._wrapper = wrapper
                source._running = True
                stream = source.packets()
                try:
                    capture = await anext(stream)
                    self.assertEqual(capture.if_chain, if_chain)
                    self.assertEqual(capture.payload, b"test")
                    self.assertEqual(capture.capture_source, "concentrator")
                finally:
                    source._running = False
                    await stream.aclose()
                wrapper._lib.lgw_send.assert_not_called()


if __name__ == "__main__":
    unittest.main()
