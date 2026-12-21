import fs from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";

export const extractDocumentText = async (filePath) => {
  const extension = path.extname(filePath).toLowerCase();

  try {
    if (extension === ".pdf") {
      const buffer = await fs.readFile(filePath);
      const parser = new PDFParse({ data: buffer });

      try {
        const result = await parser.getText();
        const text = result.text?.trim();

        if (!text) {
          throw new Error("PDF contains no extractable text");
        }

        return text;
      } finally {
        await parser.destroy();
      }
    }

    if (extension === ".docx") {
      const result = await mammoth.extractRawText({
        path: filePath
      });

      const text = result.value?.trim();

      if (!text) {
        throw new Error("DOCX contains no extractable text");
      }

      return text;
    }

    if (extension === ".doc") {
      throw new Error(
        "Legacy DOC extraction is not configured yet. Please upload DOCX or PDF."
      );
    }

    throw new Error("Unsupported document format");
  } catch (error) {
    console.error("Document extraction error:", error.message);
    throw error;
  }
};
