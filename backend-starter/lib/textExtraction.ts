export async function extractTextFromUpload(file: File): Promise<string> {
  const type = file.type.toLowerCase();

  if (type.startsWith("text/") || file.name.toLowerCase().endsWith(".txt")) {
    return file.text();
  }

  // For the MVP skeleton, PDFs/DOCX/PPTX need a parser package.
  // Suggested next packages:
  // - PDF: pdf-parse
  // - DOCX: mammoth
  // - Images: OCR provider or Tesseract
  throw new Error(
    "Text extraction is only implemented for .txt files in this starter. Add PDF/DOCX extraction next."
  );
}
