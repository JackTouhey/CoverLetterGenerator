import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';


export async function ExtractPdfContent(pdfBuffer: Buffer): Promise<string> {
    const parser = new PDFParse({ data: pdfBuffer });

    try {
        const parsedData = await parser.getText();

        return parsedData.text;

    } catch (error) {
        console.log("Error parsing PDF: ", error);
        return "Error parsing PDF :(";
    } finally {
        await parser.destroy();
    }
}

export async function ExtractDocxContent(docxBuffer: Buffer): Promise<string> {
    try {
        const result = await mammoth.extractRawText({ buffer: docxBuffer });
        return result.value;
    } catch (error) {
        console.log("Error parsing docx: ", error);
        return "Error parsing docx :(";
    }
}