# ZATCA QR Code Generator & Validator — Saudi E-Invoice (Fatoora) TLV

Generate and validate ZATCA-compliant QR codes for Saudi e-invoices (Fatoora). Encode seller name, VAT number, timestamp, invoice total and VAT amount into the official TLV format, or decode an existing QR payload and check it field by field.

## What it does

- **Encode:** invoice fields into a ZATCA TLV Base64 QR payload — Tags 1–5 for Phase 1, plus Tags 6–9 for Phase 2 (`invoiceHash`, `ecdsaSignature`, `ecdsaPublicKey`, `zatcaSignature`).
- **Decode:** an existing Base64 TLV payload back into JSON fields, with per-tag byte lengths.
- **Validate:** Saudi 15-digit VAT format (`3XXXXXXXXXXXXX3`), ISO-8601 timestamp, numeric totals, `vatTotal <= invoiceTotal`, 15% VAT math warnings, and TLV lengths (max 255 bytes per tag). Phase 2 payloads are checked for Tags 6–9; `strictPhase2` also requires Tag 9.
- **Optional SVG:** set `generateQrSvg: true` to also get a scannable `qrSvg` for each valid payload.
- **Bulk / batch:** process many invoices in one run via the `items` array (one output row per item).
- **Arabic seller names:** full UTF-8 support, so Arabic and English seller names encode and decode correctly.
- Runs offline on the data you send — it does not scrape or call ZATCA.

## Who it's for

- Saudi POS and invoicing developers adding Fatoora QR codes to receipts and invoices.
- ERP integrators generating or checking ZATCA QR payloads at scale.
- Teams doing Fatoora compliance testing of Phase 1 and Phase 2 payloads.
- AI agents and automation workflows (n8n, Make, Zapier, REST API / MCP) that need structured QR encode/decode/validate results.

## Input example

Encode one Phase 1 invoice:

```json
{
  "mode": "encode",
  "generateQrSvg": true,
  "items": [
    {
      "id": "inv-1001",
      "sellerName": "مقهى الرياض",
      "vatNumber": "310122393500003",
      "timestamp": "2026-01-15T14:30:00Z",
      "invoiceTotal": "115.00",
      "vatTotal": "15.00"
    }
  ]
}
```

To decode and validate an existing payload, use `"mode": "decode"` with `items: [{ "id": "check-1", "qrBase64": "<base64 TLV payload>" }]`. With `"mode": "auto"` (default), each item is encoded if it has invoice fields and decoded if it has `qrBase64`. For Phase 2 encoding, also pass `invoiceHash`, `ecdsaSignature`, `ecdsaPublicKey` and optionally `zatcaSignature` (all Base64).

## Output example

One dataset row per input item:

```json
{
  "id": "inv-1001",
  "mode": "encode",
  "valid": true,
  "phase": 1,
  "qrBase64": "AQ...",
  "qrSvg": "<svg ...>...</svg>",
  "decoded": {
    "sellerName": "مقهى الرياض",
    "vatNumber": "310122393500003",
    "timestamp": "2026-01-15T14:30:00Z",
    "invoiceTotal": "115.00",
    "vatTotal": "15.00"
  },
  "tagLengths": { "1": 21, "2": 15, "3": 20, "4": 6, "5": 5 },
  "errors": [],
  "warnings": []
}
```

Invalid items return `valid: false` with human-readable `errors` and `warnings` instead of failing the whole run.

## Pricing

Pay per result: **$0.001 per Actor start + $0.002 per QR processed**. For example, 1,000 invoices in one run cost about **$2.00 + starts** ($0.001 for the start, plus 1,000 × $0.002). Batching many items into one run avoids repeated start fees.

## FAQ

**Does it submit invoices to ZATCA?** No. It only encodes, decodes and validates QR payloads offline. It does not clear, report or submit invoices to ZATCA, and it does not create invoice XML or cryptographic stamps — you supply Phase 2 hash/signature values if you have them.

**Are Arabic seller names supported?** Yes. Seller names are handled as UTF-8, so Arabic names encode and decode correctly.

**Phase 1 or Phase 2?** Both. Tags 1–5 are Phase 1; adding Tags 6–9 makes it Phase 2. Set `strictPhase2: true` to require Tag 9 (`zatcaSignature`).

**Can I process many invoices at once?** Yes — pass them all in the `items` array and get one output row per item.

**Do I get a scannable QR image?** Yes, optionally: set `generateQrSvg: true` to receive an SVG in `qrSvg` alongside the Base64 payload.

---

Keywords: ZATCA, Fatoora, Saudi e-invoice, QR code generator, TLV, VAT QR, e-invoicing Saudi Arabia, فاتورة إلكترونية, رمز QR, هيئة الزكاة والضريبة
