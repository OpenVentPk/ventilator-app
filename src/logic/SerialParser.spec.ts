import DataConfig from '../constants/DataConfig';
import { processSerialData } from './SerialParser';

jest.mock('./AppLogger', () => ({ log: { error: jest.fn() } }));
jest.mock('./DataLogger', () => () => ({ onDataReading: jest.fn() }));

test('count each received packet once when reporting serial integrity', () => {
  const packet = new Array<number>(DataConfig.totalPacketLength).fill(0);
  packet.splice(0, 4, 0x24, 0x4f, 0x56, 0x50);
  packet[39] = 17; // Measured respiratory rate
  packet[47] = 0x7c; // XOR of the first 47 bytes
  packet[48] = 0x0d;

  const invalid = packet.slice();
  invalid[39] = 18; // The checksum no longer matches
  const publish = jest.fn();
  processSerialData(invalid, publish);

  const validCount = DataConfig.screenUpdateInterval + 1;
  for (let i = 0; i < validCount; i++) {
    processSerialData(packet, publish);
  }

  expect(publish).toHaveBeenCalledTimes(1);
  const reading = publish.mock.calls[0][0];
  expect(reading.respiratoryRate.value).toBe(17);
  expect(reading.packetIntegrityRatio).toBe(`1 / ${validCount + 1}`);
});
