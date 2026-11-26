const PDF_URL_PATTERN = /\.pdf(?:$|[?#])/i;

const CLOUDINARY_RAW_DOCUMENT_PATTERN =
    /^https:\/\/res\.cloudinary\.com\/[^/]+\/raw\/upload\/.*\/hyperlocal\/validations\/documents\//i;

/**
 * PDF files uploaded through /api/upload/document are stored as Cloudinary
 * "raw" assets, whose delivery URL has no file extension. Accept those URLs
 * only when they point at the certificate document folder. Ordinary URLs must
 * still end in .pdf.
 */
export function isPdfDocumentUrl(value?: string | null): boolean {
    if (!value) return false;

    return (
        PDF_URL_PATTERN.test(value) ||
        CLOUDINARY_RAW_DOCUMENT_PATTERN.test(value)
    );
}
