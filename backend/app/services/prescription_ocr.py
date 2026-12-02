from io import BytesIO

MAX_PDF_PAGES = 5
OCR_TIMEOUT_SECONDS = 15
MAX_IMAGE_PIXELS = 40_000_000


class PrescriptionOcrUnavailable(RuntimeError):
    pass


class PrescriptionOcrFailed(RuntimeError):
    pass


def extract_prescription_text(content: bytes, content_type: str) -> str:
    try:
        import pymupdf as fitz
        import pytesseract
        from PIL import Image, ImageOps
    except ImportError as error:
        raise PrescriptionOcrUnavailable(
            "Local OCR dependencies are not installed."
        ) from error

    try:
        if content_type == "application/pdf":
            return _extract_pdf_text(content, fitz, pytesseract, Image)

        with Image.open(BytesIO(content)) as source:
            if source.width * source.height > MAX_IMAGE_PIXELS:
                raise ValueError("Prescription image dimensions are too large.")
            image = ImageOps.exif_transpose(source)
            return pytesseract.image_to_string(
                image,
                timeout=OCR_TIMEOUT_SECONDS,
            ).strip()
    except pytesseract.TesseractNotFoundError as error:
        raise PrescriptionOcrUnavailable(
            "The local Tesseract executable is not installed."
        ) from error
    except (
        pytesseract.TesseractError,
        fitz.FileDataError,
        Image.DecompressionBombError,
        OSError,
        RuntimeError,
        ValueError,
    ) as error:
        raise PrescriptionOcrFailed(
            "The uploaded file could not be read with local OCR."
        ) from error


def _extract_pdf_text(content: bytes, fitz, pytesseract, image_module) -> str:
    pages = []
    with fitz.open(stream=content, filetype="pdf") as document:
        if document.page_count > MAX_PDF_PAGES:
            raise ValueError(
                f"Prescription PDF must have {MAX_PDF_PAGES} pages or fewer."
            )
        for page in document:
            pixmap = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
            with image_module.open(BytesIO(pixmap.tobytes("png"))) as image:
                pages.append(
                    pytesseract.image_to_string(
                        image,
                        timeout=OCR_TIMEOUT_SECONDS,
                    ).strip()
                )
    return "\n\n".join(text for text in pages if text)
