import assert from 'node:assert/strict';
import { decodeZatcaTlv, encodeZatcaTlv } from './zatca.js';

// 1. Phase 1 encode -> decode round-trip (English)
const p1Encoded = encodeZatcaTlv(
    0,
    {
        sellerName: 'Al Riyadh Tech LLC',
        vatNumber: '310122393500003',
        timestamp: '2026-12-26T10:30:00Z',
        invoiceTotal: '115.00',
        vatTotal: '15.00',
    },
    false,
);
assert.equal(p1Encoded.valid, true, `Expected valid Phase 1 encode, got errors: ${p1Encoded.errors.join('; ')}`);
assert.equal(p1Encoded.phaseDetected, 'phase1');
assert.ok(p1Encoded.qrBase64 && p1Encoded.qrBase64.length > 10);
assert.equal(p1Encoded.warnings.length, 0);

const p1Decoded = decodeZatcaTlv(0, p1Encoded.qrBase64!, 'decode', false);
assert.equal(p1Decoded.valid, true);
assert.equal(p1Decoded.phaseDetected, 'phase1');
assert.equal(p1Decoded.fields.sellerName, 'Al Riyadh Tech LLC');
assert.equal(p1Decoded.fields.vatNumber, '310122393500003');
assert.equal(p1Decoded.fields.invoiceTotal, '115.00');
assert.equal(p1Decoded.fields.vatTotal, '15.00');

// 2. Arabic UTF-8 seller name byte-length correctness
const arabicEncoded = encodeZatcaTlv(
    1,
    {
        sellerName: 'شركة الرياض للتقنية',
        vatNumber: '310122393500003',
        timestamp: '2026-12-26T10:30:00Z',
        invoiceTotal: 230,
        vatTotal: 30,
    },
    false,
);
assert.equal(arabicEncoded.valid, true);
const arabicDecoded = decodeZatcaTlv(1, arabicEncoded.qrBase64!, 'decode', false);
assert.equal(arabicDecoded.valid, true);
assert.equal(arabicDecoded.fields.sellerName, 'شركة الرياض للتقنية');
assert.equal(arabicDecoded.fields.invoiceTotal, '230.00');

// 3. Phase 2 encode + strictPhase2 check
const p2Encoded = encodeZatcaTlv(
    2,
    {
        sellerName: 'Al Riyadh Tech LLC',
        vatNumber: '310122393500003',
        timestamp: '2026-12-26T10:30:00Z',
        invoiceTotal: '115.00',
        vatTotal: '15.00',
        invoiceHash: Buffer.from('sha256-sample-hash').toString('base64'),
        signature: Buffer.from('ecdsa-sample-sig').toString('base64'),
        publicKey: Buffer.from('ecdsa-sample-pubkey').toString('base64'),
        stamp: Buffer.from('sample-stamp').toString('base64'),
    },
    true,
);
assert.equal(p2Encoded.valid, true);
assert.equal(p2Encoded.phaseDetected, 'phase2');

const p1UnderStrict = decodeZatcaTlv(3, p1Encoded.qrBase64!, 'validate', true);
assert.equal(p1UnderStrict.valid, false);
assert.ok(p1UnderStrict.errors.some((e) => e.includes('Tag 6')));

const p2WithoutStamp = encodeZatcaTlv(
    2,
    {
        sellerName: 'Al Riyadh Tech LLC',
        vatNumber: '310122393500003',
        timestamp: '2026-12-26T10:30:00Z',
        invoiceTotal: '115.00',
        vatTotal: '15.00',
        invoiceHash: Buffer.from('sha256-sample-hash').toString('base64'),
        signature: Buffer.from('ecdsa-sample-sig').toString('base64'),
        publicKey: Buffer.from('ecdsa-sample-pubkey').toString('base64'),
    },
    true,
);
assert.equal(p2WithoutStamp.valid, true);
assert.equal(p2WithoutStamp.phaseDetected, 'phase2');
assert.ok(p2WithoutStamp.warnings.some((w) => w.includes('Tag 9')));

// 4. Invalid VAT number
const badVat = encodeZatcaTlv(
    4,
    {
        sellerName: 'Bad VAT Co',
        vatNumber: '123456789012345',
        timestamp: '2026-12-26T10:30:00Z',
        invoiceTotal: '115.00',
        vatTotal: '15.00',
    },
    false,
);
assert.equal(badVat.valid, false);
assert.ok(badVat.errors.some((e) => e.includes('VAT')));

// 5. Invalid Base64
const badB64 = decodeZatcaTlv(5, 'not-valid-base64!!!', 'decode', false);
assert.equal(badB64.valid, false);
assert.equal(badB64.phaseDetected, 'invalid');

// 6. VAT mismatch warning (still valid, warns user)
const vatWarn = encodeZatcaTlv(
    6,
    {
        sellerName: 'Warn Co',
        vatNumber: '310122393500003',
        timestamp: '2026-12-26T10:30:00Z',
        invoiceTotal: '100.00',
        vatTotal: '5.00',
    },
    false,
);
assert.equal(vatWarn.valid, true);
assert.ok(vatWarn.warnings.some((w) => w.includes('15%')));

// 7. Documented README encode/decode example payload
const readmePayload =
    'ARXZhdmC2YfZiSDYp9mE2LHZitin2LYCDzMxMDEyMjM5MzUwMDAwMwMUMjAyNi0xMi0yNlQxMDozMDowMFoEBjExNS4wMAUFMTUuMDA=';
const readmeEncoded = encodeZatcaTlv(
    7,
    {
        sellerName: 'مقهى الرياض',
        vatNumber: '310122393500003',
        timestamp: '2026-12-26T10:30:00Z',
        invoiceTotal: '115.00',
        vatTotal: '15.00',
    },
    false,
);
assert.equal(readmeEncoded.valid, true);
assert.equal(readmeEncoded.qrBase64, readmePayload);
const readmeDecoded = decodeZatcaTlv(7, readmePayload, 'decode', false);
assert.equal(readmeDecoded.valid, true);
assert.equal(readmeDecoded.fields.sellerName, 'مقهى الرياض');
assert.equal(readmeDecoded.fields.vatNumber, '310122393500003');
assert.equal(readmeDecoded.fields.timestamp, '2026-12-26T10:30:00Z');
assert.equal(readmeDecoded.fields.invoiceTotal, '115.00');
assert.equal(readmeDecoded.fields.vatTotal, '15.00');

console.log('ALL 7 ZATCA TLV UNIT TEST GROUPS PASSED');
