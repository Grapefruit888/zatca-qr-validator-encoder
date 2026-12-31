# ZATCA QR Code Generator & Validator — Saudi E-Invoice (Fatoora) TLV

Generate and validate ZATCA-compliant QR codes for Saudi e-invoices (Fatoora). Encode seller name, VAT number, timestamp, invoice total and VAT amount into the official TLV format, or decode an existing QR payload and check it field by field.

**Pricing:** $0.002 per QR processed plus the Apify actor-start fee of $0.001 per GB memory.

**Limits:** This Actor does not sign invoices, create invoice XML, or submit anything to ZATCA. It only encodes, decodes, and validates the QR payload data you send.

## Related Actors

- [GCC IBAN, VAT & CR Validator](https://apify.com/marwan2342354/gcc-iban-vat-cr-validator) — check Saudi/GCC IBANs, VAT numbers, and commercial registrations.
- [ZATCA Phase 2 E-Invoice XML Validator](https://apify.com/marwan2342354/zatca-einvoice-xml-validator) — this QR tool covers Phase 1 QR / TLV payloads; the XML Actor validates the full Phase 2 UBL XML invoice.

## What it does

- **Encode:** invoice fields into a ZATCA TLV Base64 QR payload — Tags 1–5 for Phase 1, plus Tags 6–9 for Phase 2 (`invoiceHash`, `signature`, `publicKey`, `stamp`).
- **Decode:** an existing Base64 TLV payload back into JSON fields, with per-tag byte lengths.
- **Validate:** Saudi 15-digit VAT format (`3XXXXXXXXXXXXX3`), ISO-8601 timestamp, numeric totals, `vatTotal <= invoiceTotal`, 15% VAT math warnings, and TLV lengths (max 255 bytes per tag). Phase 2 payloads are checked for Tags 6–9. `strictPhase2` requires Tags 6–8; a missing Tag 9 (`stamp`) is reported as a warning.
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
      "sellerName": "مقهى الرياض",
      "vatNumber": "310122393500003",
      "timestamp": "2026-12-26T10:30:00Z",
      "invoiceTotal": "115.00",
      "vatTotal": "15.00"
    }
  ]
}
```

To decode and validate the payload produced by that encode example, run:

```json
{
  "mode": "decode",
  "items": [
    {
      "qrBase64": "ARXZhdmC2YfZiSDYp9mE2LHZitin2LYCDzMxMDEyMjM5MzUwMDAwMwMUMjAyNi0xMi0yNlQxMDozMDowMFoEBjExNS4wMAUFMTUuMDA="
    }
  ]
}
```

With `"mode": "auto"` (default), each item is encoded if it has invoice fields and decoded if it has `qrBase64`. For Phase 2 encoding, also pass `invoiceHash`, `signature`, `publicKey`, and optionally `stamp` (all Base64).

## Output example

One dataset row per input item. This is the encode result for the Phase 1 example above (`qrSvg` is included when `generateQrSvg` is true):

```json
{
  "index": 0,
  "action": "encode",
  "valid": true,
  "phaseDetected": "phase1",
  "qrBase64": "ARXZhdmC2YfZiSDYp9mE2LHZitin2LYCDzMxMDEyMjM5MzUwMDAwMwMUMjAyNi0xMi0yNlQxMDozMDowMFoEBjExNS4wMAUFMTUuMDA=",
  "qrSvg": "<svg ...>...</svg>",
  "fields": {
    "sellerName": "مقهى الرياض",
    "vatNumber": "310122393500003",
    "timestamp": "2026-12-26T10:30:00Z",
    "invoiceTotal": "115.00",
    "vatTotal": "15.00"
  },
  "tags": [
    { "tag": 1, "label": "Seller's Name", "length": 21, "value": "مقهى الرياض", "encoding": "utf8" },
    { "tag": 2, "label": "VAT Registration Number", "length": 15, "value": "310122393500003", "encoding": "utf8" },
    { "tag": 3, "label": "Invoice Timestamp", "length": 20, "value": "2026-12-26T10:30:00Z", "encoding": "utf8" },
    { "tag": 4, "label": "Invoice Total (with VAT)", "length": 6, "value": "115.00", "encoding": "utf8" },
    { "tag": 5, "label": "VAT Total", "length": 5, "value": "15.00", "encoding": "utf8" }
  ],
  "errors": [],
  "warnings": []
}
```

Invalid items return `valid: false` with human-readable `errors` and `warnings` instead of failing the whole run.

## Pricing

Pay per event: **$0.002 per QR processed**, plus the Apify actor-start fee of **$0.001 per GB of memory** (minimum 1 GB). For example, 1,000 invoices in one run at the default 1 GB cost about **$2.00 + $0.001**. Batching many items into one run avoids repeated start fees.

## FAQ

**Does it submit invoices to ZATCA?** No. It only encodes, decodes and validates QR payloads offline. It does not sign invoices, create invoice XML, or clear, report, or submit invoices to ZATCA. You supply Phase 2 hash/signature values if you have them.

**Are Arabic seller names supported?** Yes. Seller names are handled as UTF-8, so Arabic names encode and decode correctly.

**Phase 1 or Phase 2?** Both. Tags 1–5 are Phase 1. Adding Tags 6–8 (`invoiceHash`, `signature`, `publicKey`) makes it Phase 2; Tag 9 (`stamp`) is optional. Set `strictPhase2: true` to require Tags 6–8. A missing Tag 9 is a warning, including in strict mode.

**Can I process many invoices at once?** Yes — pass them all in the `items` array and get one output row per item.

**Do I get a scannable QR image?** Yes, optionally: set `generateQrSvg: true` to receive an SVG in `qrSvg` alongside the Base64 payload.

---

Keywords: ZATCA, Fatoora, Saudi e-invoice, QR code generator, TLV, VAT QR, e-invoicing Saudi Arabia, فاتورة إلكترونية, رمز QR, هيئة الزكاة والضريبة
