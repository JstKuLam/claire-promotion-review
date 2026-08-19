const puppeteer = require('puppeteer');
const { PDFDocument } = require('pdf-lib');
const fs = require('fs');
const path = require('path');

async function exportPdf() {
  console.log('Starting PDF export with Puppeteer & pdf-lib...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--allow-file-access-from-files']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 2 });

  const htmlPath = 'file://' + path.resolve(__dirname, 'index.html');
  await page.goto(htmlPath, { waitUntil: 'networkidle0' });

  // Wait for fonts to load
  await page.evaluateHandle('document.fonts.ready');

  // Inject styles to disable transitions/animations and hide UI controls
  await page.addStyleTag({
    content: `
      * {
        animation: none !important;
        transition: none !important;
      }
      .controls, #progress, .notes {
        display: none !important;
      }
      body {
        margin: 0 !important;
        padding: 0 !important;
        background: transparent !important;
      }
      .stage {
        position: static !important;
      }
      .deck {
        position: static !important;
        left: 0 !important;
        top: 0 !important;
        transform: none !important;
        box-shadow: none !important;
      }
    `
  });

  const slideCount = await page.evaluate(() => document.querySelectorAll('.slide').length);
  console.log(`Found ${slideCount} slides to export.`);

  const mergedPdf = await PDFDocument.create();

  for (let i = 0; i < slideCount; i++) {
    console.log(`Rendering slide ${i + 1} / ${slideCount}...`);
    await page.evaluate((index) => {
      window.show(index);
    }, i);

    await new Promise(r => setTimeout(r, 100));

    const pdfBuffer = await page.pdf({
      width: '1600px',
      height: '900px',
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      pageRanges: '1'
    });

    const slidePdfDoc = await PDFDocument.load(pdfBuffer);
    const [copiedPage] = await mergedPdf.copyPages(slidePdfDoc, [0]);
    mergedPdf.addPage(copiedPage);
  }

  const outputPath = path.resolve(__dirname, 'claire-promotion-presentation.pdf');
  const mergedPdfBytes = await mergedPdf.save();
  fs.writeFileSync(outputPath, mergedPdfBytes);

  console.log(`\n✅ PDF export completed successfully! Saved to: ${outputPath}`);
  await browser.close();
}

exportPdf().catch(err => {
  console.error('Export failed:', err);
  process.exit(1);
});
