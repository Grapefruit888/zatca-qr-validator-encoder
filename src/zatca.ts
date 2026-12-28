export interface ZatcaInvoiceFields {
    sellerName: string;
    vatNumber: string;
    timestamp: string;
    invoiceTotal: string | number;
    vatTotal: string | number;
    // Phase 2 optional cryptographic fields (Base64 strings or UTF-8)
    invoiceHash?: string;
    signature?: string;
    publicKey?: string;
    stamp?: string;
}

export interface ZatcaInputItem extends Partial<ZatcaInvoiceFields> {
    qrBase64?: string;
}

export interface DecodedTag {
    tag: number;
    label: string;
    length: number;
    value: string;
    encoding: 'utf8' | 'base64';
}

export interface ZatcaResult {
    index: number;
    action: 'encode' | 'decode' | 'validate';
    valid: boolean;
    phaseDetected: 'phase1' | 'phase2' | 'invalid';
    qrBase64: string | null;
    qrSvg?: string;
    fields: Record<string, string>;
    tags: DecodedTag[];
    errors: string[];
    warnings: string[];
}

const TAG_META: Record<number, { key: string; label: string; encoding: 'utf8' | 'base64' }> = {
    1: { key: 'sellerName', label: "Seller's Name", encoding: 'utf8' },
    2: { key: 'vatNumber', label: 'VAT Registration Number', encoding: 'utf8' },
    3: { key: 'timestamp', label: 'Invoice Timestamp', encoding: 'utf8' },
    4: { key: 'invoiceTotal', label: 'Invoice Total (with VAT)', encoding: 'utf8' },
    5: { key: 'vatTotal', label: 'VAT Total', encoding: 'utf8' },
    6: { key: 'invoiceHash', label: 'XML Invoice Hash (Phase 2)', encoding: 'base64' },
    7: { key: 'signature', label: 'ECDSA Signature (Phase 2)', encoding: 'base64' },
    8: { key: 'publicKey', label: 'ECDSA Public Key (Phase 2)', encoding: 'base64' },
    9: { key: 'stamp', label: 'Cryptographic Stamp (Phase 2)', encoding: 'base64' },
};

const SAUDI_VAT_REGEX = /^3\d{13}3$/;
const STRICT_BASE64_REGEX = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function formatAmount(value: string | number): string {
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) return String(value);
        return value.toFixed(2);
    }
    return value.trim();
}

function isValidIsoTimestamp(value: string): boolean {
    if (!value || !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.test(value)) {
        return false;
    }
    const normalized = value.includes('T') ? value : value.replace(' ', 'T');
    const parsed = Date.parse(normalized);
    return Number.isFinite(parsed);
}

function parsePhase2Buffer(raw: string): Buffer {
    const trimmed = raw.trim();
    if (trimmed.length > 0 && trimmed.length % 4 === 0 && STRICT_BASE64_REGEX.test(trimmed)) {
        return Buffer.from(trimmed, 'base64');
    }
    return Buffer.from(trimmed, 'utf8');
}

export function validateFields(
    fields: Record<string, string>,
    strictPhase2: boolean,
): { errors: string[]; warnings: string[]; phaseDetected: 'phase1' | 'phase2' | 'invalid' } {
    const errors: string[] = [];
    const warnings: string[] = [];

    const requiredPhase1 = [1, 2, 3, 4, 5] as const;
    for (const tagNum of requiredPhase1) {
        const meta = TAG_META[tagNum];
        const val = fields[meta.key];
        if (val === undefined || val.trim() === '') {
            errors.push(`Missing required Tag ${tagNum} (${meta.label}).`);
        }
    }

    if (fields.vatNumber !== undefined && fields.vatNumber.trim() !== '') {
        if (!SAUDI_VAT_REGEX.test(fields.vatNumber.trim())) {
            errors.push(
                `Tag 2 (VAT Number) '${fields.vatNumber}' is invalid. Saudi ZATCA VAT numbers must be exactly 15 digits starting and ending with '3'.`,
            );
        }
    }

    if (fields.timestamp !== undefined && fields.timestamp.trim() !== '') {
        if (!isValidIsoTimestamp(fields.timestamp.trim())) {
            errors.push(
                `Tag 3 (Timestamp) '${fields.timestamp}' is not a valid ISO-8601 date/time (example: 2026-12-26T10:30:00Z).`,
            );
        }
    }

    const totalNum = fields.invoiceTotal !== undefined ? Number(fields.invoiceTotal) : NaN;
    const vatNum = fields.vatTotal !== undefined ? Number(fields.vatTotal) : NaN;

    if (fields.invoiceTotal !== undefined && fields.invoiceTotal.trim() !== '') {
        if (!Number.isFinite(totalNum) || totalNum < 0) {
            errors.push(`Tag 4 (Invoice Total) '${fields.invoiceTotal}' must be a non-negative number.`);
        }
    }

    if (fields.vatTotal !== undefined && fields.vatTotal.trim() !== '') {
        if (!Number.isFinite(vatNum) || vatNum < 0) {
            errors.push(`Tag 5 (VAT Total) '${fields.vatTotal}' must be a non-negative number.`);
        }
    }

    if (Number.isFinite(totalNum) && Number.isFinite(vatNum) && totalNum >= 0 && vatNum >= 0) {
        if (vatNum > totalNum) {
            errors.push(`Tag 5 (VAT Total ${vatNum}) cannot exceed Tag 4 (Invoice Total ${totalNum}).`);
        } else if (totalNum > 0) {
            const expected15PctVat = Number(((totalNum / 1.15) * 0.15).toFixed(2));
            if (vatNum > 0 && Math.abs(vatNum - expected15PctVat) > 0.05) {
                warnings.push(
                    `VAT amount (${vatNum.toFixed(2)}) differs from standard 15% Saudi VAT on total (${expected15PctVat.toFixed(2)}). Check for zero-rated/exempt items.`,
                );
            }
        }
    }

    const hasTag6 = Boolean(fields.invoiceHash);
    const hasTag7 = Boolean(fields.signature);
    const hasTag8 = Boolean(fields.publicKey);
    const hasTag9 = Boolean(fields.stamp);
    const hasAnyPhase2 = hasTag6 || hasTag7 || hasTag8 || hasTag9;
    const hasCorePhase2 = hasTag6 && hasTag7 && hasTag8;

    if (strictPhase2) {
        if (!hasTag6) errors.push('Missing required Phase 2 Tag 6 (XML Invoice Hash).');
        if (!hasTag7) errors.push('Missing required Phase 2 Tag 7 (ECDSA Signature).');
        if (!hasTag8) errors.push('Missing required Phase 2 Tag 8 (ECDSA Public Key).');
        if (!hasTag9) {
            warnings.push('Tag 9 (Cryptographic Stamp) is omitted; note that ZATCA requires Tag 9 for simplified tax invoices.');
        }
    } else if (hasAnyPhase2 && !hasCorePhase2) {
        warnings.push('Partial Phase 2 tags detected. Full Phase 2 requires Tags 6, 7, and 8.');
    }

    let phaseDetected: 'phase1' | 'phase2' | 'invalid' = 'invalid';
    if (errors.length === 0) {
        phaseDetected = hasCorePhase2 ? 'phase2' : 'phase1';
    }

    return { errors, warnings, phaseDetected };
}

export function encodeZatcaTlv(
    index: number,
    item: ZatcaInputItem,
    strictPhase2: boolean,
): ZatcaResult {
    const fields: Record<string, string> = {};
    const tags: DecodedTag[] = [];
    const chunks: Buffer[] = [];
    const encodeErrors: string[] = [];

    const orderedEntries: Array<{ tag: number; raw?: string | number }> = [
        { tag: 1, raw: item.sellerName },
        { tag: 2, raw: item.vatNumber },
        { tag: 3, raw: item.timestamp },
        { tag: 4, raw: item.invoiceTotal !== undefined ? formatAmount(item.invoiceTotal) : undefined },
        { tag: 5, raw: item.vatTotal !== undefined ? formatAmount(item.vatTotal) : undefined },
        { tag: 6, raw: item.invoiceHash },
        { tag: 7, raw: item.signature },
        { tag: 8, raw: item.publicKey },
        { tag: 9, raw: item.stamp },
    ];

    for (const entry of orderedEntries) {
        if (entry.raw === undefined || String(entry.raw).trim() === '') continue;
        const meta = TAG_META[entry.tag];
        const valueStr = String(entry.raw).trim();
        const valueBuf = meta.encoding === 'utf8'
            ? Buffer.from(valueStr, 'utf8')
            : parsePhase2Buffer(valueStr);

        if (valueBuf.length > 255) {
            encodeErrors.push(
                `Tag ${entry.tag} (${meta.label}) exceeds maximum single-byte TLV length of 255 bytes (got ${valueBuf.length} bytes).`,
            );
            continue;
        }

        fields[meta.key] = meta.encoding === 'utf8' ? valueStr : valueBuf.toString('base64');
        tags.push({
            tag: entry.tag,
            label: meta.label,
            length: valueBuf.length,
            value: fields[meta.key],
            encoding: meta.encoding,
        });
        chunks.push(Buffer.from([entry.tag, valueBuf.length]), valueBuf);
    }

    const validation = validateFields(fields, strictPhase2);
    const errors = [...encodeErrors, ...validation.errors];
    const valid = errors.length === 0;
    const qrBase64 = chunks.length > 0 && encodeErrors.length === 0
        ? Buffer.concat(chunks).toString('base64')
        : null;

    return {
        index,
        action: 'encode',
        valid,
        phaseDetected: valid ? validation.phaseDetected : 'invalid',
        qrBase64,
        fields,
        tags,
        errors,
        warnings: validation.warnings,
    };
}

export function decodeZatcaTlv(
    index: number,
    qrBase64Raw: string,
    action: 'decode' | 'validate',
    strictPhase2: boolean,
): ZatcaResult {
    const cleaned = qrBase64Raw.replace(/\s+/g, '');
    const errors: string[] = [];
    const warnings: string[] = [];
    const fields: Record<string, string> = {};
    const tags: DecodedTag[] = [];

    if (!cleaned) {
        return {
            index,
            action,
            valid: false,
            phaseDetected: 'invalid',
            qrBase64: null,
            fields,
            tags,
            errors: ['qrBase64 is empty.'],
            warnings,
        };
    }

    if (cleaned.length % 4 !== 0 || !STRICT_BASE64_REGEX.test(cleaned)) {
        return {
            index,
            action,
            valid: false,
            phaseDetected: 'invalid',
            qrBase64: cleaned,
            fields,
            tags,
            errors: ['Input string is not valid Base64.'],
            warnings,
        };
    }

    const buffer = Buffer.from(cleaned, 'base64');
    const seenTags = new Set<number>();
    let offset = 0;

    while (offset < buffer.length) {
        if (offset + 2 > buffer.length) {
            errors.push(`Truncated TLV header at byte offset ${offset}.`);
            break;
        }
        const tag = buffer[offset];
        const length = buffer[offset + 1];
        offset += 2;

        if (offset + length > buffer.length) {
            errors.push(
                `Truncated TLV value for Tag ${tag}: declared ${length} bytes, only ${buffer.length - offset} bytes remaining.`,
            );
            break;
        }

        const valueSlice = buffer.subarray(offset, offset + length);
        offset += length;

        if (seenTags.has(tag)) {
            warnings.push(`Duplicate TLV Tag ${tag} encountered; latest value kept.`);
        }
        seenTags.add(tag);

        const meta = TAG_META[tag];
        if (!meta) {
            warnings.push(`Unknown TLV Tag ${tag} (${length} bytes) ignored for validation.`);
            tags.push({
                tag,
                label: `Unknown Tag ${tag}`,
                length,
                value: valueSlice.toString('base64'),
                encoding: 'base64',
            });
            continue;
        }

        const decodedValue = meta.encoding === 'utf8'
            ? valueSlice.toString('utf8')
            : valueSlice.toString('base64');

        fields[meta.key] = decodedValue;
        tags.push({
            tag,
            label: meta.label,
            length,
            value: decodedValue,
            encoding: meta.encoding,
        });
    }

    const validation = validateFields(fields, strictPhase2);
    const allErrors = [...errors, ...validation.errors];
    const allWarnings = [...warnings, ...validation.warnings];
    const valid = allErrors.length === 0;

    return {
        index,
        action,
        valid,
        phaseDetected: valid ? validation.phaseDetected : 'invalid',
        qrBase64: cleaned,
        fields,
        tags,
        errors: allErrors,
        warnings: allWarnings,
    };
}
