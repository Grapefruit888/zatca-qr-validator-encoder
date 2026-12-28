import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import { decodeZatcaTlv, encodeZatcaTlv } from './zatca.js';

async function main() {
    // Sample 1: Arabic Phase 1 invoice + SVG generation
    const s1 = encodeZatcaTlv(
        0,
        {
            sellerName: 'مؤسسة النور التجارية',
            vatNumber: '300000000000003',
            timestamp: '2026-12-26T09:00:00Z',
            invoiceTotal: '115.00',
            vatTotal: '15.00',
        },
        false,
    );
    assert.equal(s1.valid, true, 'Smoke 1 failed: Arabic Phase 1 encode invalid');
    assert.ok(s1.qrBase64, 'Smoke 1 failed: missing qrBase64');
    const svg = await QRCode.toString(s1.qrBase64, { type: 'svg' });
    assert.ok(svg.includes('<svg'), 'Smoke 1 failed: SVG output missing');

    // Sample 2: Decode round-trip
    const s2 = decodeZatcaTlv(1, s1.qrBase64, 'decode', false);
    assert.equal(s2.valid, true, 'Smoke 2 failed: decode round-trip invalid');
    assert.equal(s2.fields.sellerName, 'مؤسسة النور التجارية');

    // Sample 3: Strict Phase 2 validation
    const s3 = encodeZatcaTlv(
        2,
        {
            sellerName: 'Smoke Corp',
            vatNumber: '310122393500003',
            timestamp: '2026-12-26T09:00:00Z',
            invoiceTotal: '575.00',
            vatTotal: '75.00',
            invoiceHash: Buffer.from('smoke-hash').toString('base64'),
            signature: Buffer.from('smoke-sig').toString('base64'),
            publicKey: Buffer.from('smoke-pub').toString('base64'),
        },
        true,
    );
    assert.equal(s3.valid, true, 'Smoke 3 failed: Phase 2 encode invalid');
    assert.equal(s3.phaseDetected, 'phase2');

    console.log('SMOKE TEST OK (3/3 samples passed)');
}

main().catch((err) => {
    console.error('SMOKE TEST FAILED:', err);
    process.exit(1);
});
