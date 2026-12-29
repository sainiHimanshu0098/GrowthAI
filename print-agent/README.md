# Growth Ai Windows Print Agent

The agent runs on the shop computer, polls the Growth Ai API over an outbound connection, and submits approved jobs to a Windows printer. It supports PDF and common images through the Windows printer driver. DOC/DOCX files need LibreOffice installed so the agent can convert them to PDF.

## Setup

1. Install Node.js 20 or newer on the shop computer.
2. Install and test the printer in Windows Settings. Set the intended printer as Windows default, or add `printerName` to the config JSON.
3. Install LibreOffice if the shop accepts DOC/DOCX files.
4. Download the private agent config from Growth Ai > Add Printer and save it beside `agent.js` as `print-agent-config.json`. Keep this file secret.
5. From the app folder run `npm install`, then `npm run print-agent`.
6. Run `powershell -ExecutionPolicy Bypass -File .\print-agent\install-agent.ps1` to start the agent when the shop owner signs in.

The agent prints jobs only after shop approval for cash, or verified payment for online orders. Test-mode online checkout is not eligible for automatic printing. The agent reports that a job was submitted to the Windows print spooler; it cannot prove that the paper physically came out.

## Printer check

On the Windows shop PC, run `npm run printer-check` from the project folder to list installed printers. To submit an A4 test page, run `npm run printer-check -- --print "Exact Windows printer name"`. A virtual PDF printer may prompt for a file. Check the physical output or saved PDF yourself.

The owner Add printer page also offers a downloadable test PDF and shows the most recent agent heartbeat and reported printer names. An online agent does not guarantee that paper is available or that a printer is working.
