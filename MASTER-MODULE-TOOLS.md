# GrowthAI Master Module tools

## Run locally

From the project folder:

```powershell
npm install
npm run dev
```

Open the Vite URL shown in the terminal, sign in as the shop owner, then open **Master module**. Each tile opens its own route under `/owner/master/tools/<tool-id>`. Processing stays in the browser unless a feature is marked as requiring an integration below.

## Tool status

| Tool | Status and practical limits |
| --- | --- |
| Passport Photo Maker | Implemented: face framing, 35×45 mm / 2×2 inch / 50×70 mm / custom size, background, brightness/contrast, optional name/date, JPG/PNG, 150/300/600 DPI, 4×6 / 3-A4 strip / A4 / 5×7 / custom paper, photo-count presets, cutting lines, PDF save and print preview. Check the preview and actual printer scaling before issuing customer copies. |
| Passport Photo Joiner | Implemented: arrange several images on a page, save PNG/PDF or print. |
| 4 Photo Print Layout | Implemented: repeat one image for a configurable count, save/print. |
| Background Remover | Implemented with local subject segmentation; plain backgrounds and manual subject-area adjustment help. Inspect edges before printing. |
| Photo, Sign & Thumb Crop | Implemented: upload a scan image or first PDF page; free-box/lasso crop each mode, rotate, set dimensions and units, adjust brightness/contrast, show live estimated KB, download a selected crop, compress toward a target KB and create an A4 PDF with cut lines. Exact KB is an approximate target, not guaranteed. |
| QR Code Maker | Static QR for UPI, contacts, URLs, Wi-Fi, messaging and other content. Live preview, colors, patterns, optional logo, PNG/SVG and print. Test scans after styling. |
| Name, Date & Sign Photo Maker | Local photo preview, date shortcuts, typography, draggable photo/text, optional drawn or uploaded signature, JPG/PNG and print. |
| Rotate and Crop | Implemented: rotate, flip, center crop, brightness and contrast. |
| ID Card Cutter | Implemented through the Document Tool's manual corner crop. |
| Smart ID Maker | Implemented as a generic sample card, marked not an official government ID. |
| Photo Resizer in KB | Implemented: dimensions and approximate JPEG target size; exact KB cannot be guaranteed for every image. |
| PDF Photo Extractor | Page-to-JPG export is implemented. Extracting original embedded image objects from arbitrary PDFs is not supported by the current PDF library. |
| Document Scanner | Implemented: image input, corner adjustment, rotation, background/brightness controls and export. |
| WhatsApp Photo Cropper | Implemented with the local document crop tool. |
| AI Document Scanner | Local edge/corner detection is available. No cloud AI or OCR is claimed/configured. |
| Blur and Redact | Implemented: exported cover boxes are flattened into the image, permanently hiding covered pixels. |
| Image to PDF | Implemented: multiple images, ordering and page size. |
| PDF to Image | Implemented: save the selected PDF page as JPG. |
| PDF Cut and Paste | Implemented: copy selected pages in a typed order; repeats are allowed. |
| PDF to Word | Implemented as a text-only DOCX export. It does not preserve the original layout/tables or OCR scanned pages. |
| Compress PDF | Implemented by rasterizing pages at chosen JPEG quality. This removes selectable text and can affect quality. |
| Merge PDF | Implemented: reorder files and combine PDF/image input. |
| PDF Watermark | Text or PNG/JPG watermark, live page preview, rotation, colors, opacity, placement, repeated grid and page numbers. Batch export as ZIP. Standard PDF fonts have limited character coverage. |
| Image KB Resizer | Batch JPG/PNG export, presets, dimensions in px/cm/mm, DPI, fit and approximate JPG target size. ZIP download. Fixed dimensions can prevent reaching the target. |
| PDF Password | Not enabled. `pdf-lib` in this app does not apply PDF encryption; a verified encryption backend/library is required before claiming password protection. Suggested integration: `POST /api/owner/master/pdf-password`. |
| PDF Brightness | Implemented: brightness/contrast and JPG or rasterized PDF export. |
| Split PDF | Implemented: select ranges, odd pages, even pages or all pages. |
| ZIP Creator | Implemented: create a local ZIP from selected files. |
| Extract ZIP | Implemented: select archive entries and download them in a new ZIP. |
| Custom PDF Generator | Implemented: simple filled template export. |
| Custom Image Collection | Implemented: arrange selected images and save/print. |
| Typing Master | Implemented: English/Hindi practice, one-minute timer, WPM and accuracy highlighting. |
| OMR Sheet Generator | Implemented: configurable printable answer sheet. Automatic OMR evaluation is not included. |
| Notebook/Paper Cover Maker | Implemented: editable cover fields and PDF export. |
| Resume Maker | Editable personal details, photo, summary, experience, education, projects, skills, certifications and declaration. Ten templates, live preview, typography and paper controls, browser autosave, JSON backup/restore and print/save as PDF. Text-based PDF import extracts text for manual placement. Scanned PDFs and exact layout cloning are not supported. |
| YouTube Tag & Title Helper | Not enabled until a real AI provider is configured. Suggested integration: `POST /api/owner/master/youtube-helper`; keep the provider key server-side. |
| Age Calculator | Implemented: date of birth and reference date. |
| Basic Calculator | Implemented: arithmetic and percent expressions. |
| Interest Calculator | Implemented: simple interest, formula and total. |

Uploaded files are handled client-side for the local tools; they are not sent to an API by these components. Clear/reset controls are provided where files are selected.
