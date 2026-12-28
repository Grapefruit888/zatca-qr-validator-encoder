import { Actor, log } from 'apify';
import QRCode from 'qrcode';
import {
    decodeZatcaTlv,
    encodeZatcaTlv,
    type ZatcaInputItem,
    type ZatcaResult,
} from './zatca.js';

interface ActorInput {
    mode?: 'auto' | 'decode' | 'encode' | 'validate';
    strictPhase2?: boolean;
    generateQrSvg?: boolean;
    items?: ZatcaInputItem[];
}

await Actor.init();

try {
    const input = (await Actor.getInput<ActorInput>()) ?? {};
    const mode = input.mode ?? 'auto';
    const strictPhase2 = Boolean(input.strictPhase2);
    const generateQrSvg = Boolean(input.generateQrSvg);
    const items = input.items;

    if (!Array.isArray(items) || items.length === 0) {
        throw new Error(
            'Input `items` must be a non-empty array. Pass `{ "qrBase64": "..." }` to decode/validate, or `{ "sellerName", "vatNumber", "timestamp", "invoiceTotal", "vatTotal" }` to encode.',
        );
    }

    // Charge start event once input is confirmed valid
    const startCharge = await Actor.charge({ eventName: 'actor-start', count: 1 });
    if (startCharge.eventChargeLimitReached) {
        log.warning('Caller budget cap reached at actor-start. Exiting cleanly.');
        await Actor.exit();
    }

    let processedCount = 0;
    let validCount = 0;

    for (let i = 0; i < items.length; i++) {
        const item = items[i] ?? {};
        let result: ZatcaResult;

        const hasQrBase64 = typeof item.qrBase64 === 'string' && item.qrBase64.trim().length > 0;
        const resolvedAction: 'encode' | 'decode' | 'validate' = mode === 'auto'
            ? (hasQrBase64 ? 'decode' : 'encode')
            : mode;

        if (resolvedAction === 'encode') {
            result = encodeZatcaTlv(i, item, strictPhase2);
        } else {
            result = decodeZatcaTlv(i, item.qrBase64 ?? '', resolvedAction, strictPhase2);
        }

        if (generateQrSvg && result.qrBase64 && result.valid) {
            result.qrSvg = await QRCode.toString(result.qrBase64, {
                type: 'svg',
                errorCorrectionLevel: 'M',
                margin: 2,
            });
        }

        await Actor.pushData(result);
        processedCount += 1;
        if (result.valid) validCount += 1;

        // Only charge per successfully processed item (respecting caller spending cap)
        const chargeResult = await Actor.charge({ eventName: 'qr-processed', count: 1 });
        if (chargeResult.eventChargeLimitReached) {
            log.info(`Caller budget cap reached after ${processedCount} items. Stopping gracefully.`);
            break;
        }
    }

    log.info(`Finished processing ${processedCount} item(s). Valid: ${validCount}, Invalid: ${processedCount - validCount}.`);
} catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log.error(`ZATCA QR Actor failed: ${message}`);
    throw error;
} finally {
    await Actor.exit();
}
