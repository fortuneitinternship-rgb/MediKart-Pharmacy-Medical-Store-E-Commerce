
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import UploadPrescription from "./UploadPrescription";

import {
    getPrescriptions,
    uploadPrescription,
} from "../../api/submissionsApi";

import { getApiErrorMessage } from "../../services/api";

jest.mock("../../api/submissionsApi", () => ({
    getPrescriptions: jest.fn(),
    uploadPrescription: jest.fn(),
}));

jest.mock("../../services/api", () => ({
    getApiErrorMessage: jest.fn(),
}));

jest.mock("./UploadPrescription.css", () => ({}));

jest.mock("react-icons/fa", () => ({
    FaFileMedical: () => <span data-testid="file-medical-icon" />,
    FaUpload: () => <span data-testid="upload-icon" />,
    FaTrash: () => <span data-testid="trash-icon" />,
    FaCheckCircle: () => <span data-testid="check-icon" />,
}));

describe("UploadPrescription Component", () => {
    const mockPrescription = {
        id: 101,
        filename: "prescription.pdf",
        ocr_status: "completed",
    };

    beforeEach(() => {
        jest.clearAllMocks();

        getPrescriptions.mockResolvedValue([]);

        uploadPrescription.mockResolvedValue(mockPrescription);

        getApiErrorMessage.mockImplementation(
            (error, fallback) => error?.message || fallback
        );

        window.alert = jest.fn();
    });

    const createFile = (
        name = "prescription.pdf",
        type = "application/pdf",
        size = 1024
    ) => {
        const file = new File(["test file content"], name, { type });

        Object.defineProperty(file, "size", {
            value: size,
        });

        return file;
    };

    const selectPrescription = (file) => {
        fireEvent.change(
            screen.getByLabelText(/choose prescription/i),
            {
                target: { files: [file] },
            }
        );
    };

    const selectVideo = (file) => {
        fireEvent.change(
            screen.getByLabelText(/choose video proof/i),
            {
                target: { files: [file] },
            }
        );
    };

    const selectBothFiles = () => {
        selectPrescription(createFile());

        selectVideo(
            createFile("proof.mp4", "video/mp4")
        );
    };

    test("renders the upload prescription page", async () => {
        render(<UploadPrescription />);

        expect(
            screen.getByRole("heading", {
                name: /upload prescription/i,
            })
        ).toBeInTheDocument();

        expect(
            screen.getByText(/short video proof/i)
        ).toBeInTheDocument();

        expect(
            screen.getByText(/choose prescription/i)
        ).toBeInTheDocument();

        expect(
            screen.getByText(/choose video proof/i)
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", {
                name: /submit prescription/i,
            })
        ).toBeDisabled();

        await waitFor(() => {
            expect(getPrescriptions).toHaveBeenCalledTimes(1);
        });
    });

    test("loads existing prescriptions", async () => {
        getPrescriptions.mockResolvedValue([mockPrescription]);

        render(<UploadPrescription />);

        expect(
            await screen.findByText("prescription.pdf")
        ).toBeInTheDocument();

        expect(
            screen.getByText(/OCR: completed/i)
        ).toBeInTheDocument();
    });

    test("shows an error when prescriptions fail to load", async () => {
        getPrescriptions.mockRejectedValue(
            new Error("Unable to load prescriptions")
        );

        render(<UploadPrescription />);

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Unable to load prescriptions");

        expect(getApiErrorMessage).toHaveBeenCalled();
    });

    test("accepts a valid PDF prescription", async () => {
        render(<UploadPrescription />);

        selectPrescription(createFile());

        expect(
            await screen.findByText("prescription.pdf")
        ).toBeInTheDocument();
    });

    test("accepts a valid JPEG prescription", () => {
        render(<UploadPrescription />);

        selectPrescription(
            createFile("prescription.jpg", "image/jpeg")
        );

        expect(
            screen.getByText("prescription.jpg")
        ).toBeInTheDocument();
    });

    test("accepts a valid PNG prescription", () => {
        render(<UploadPrescription />);

        selectPrescription(
            createFile("prescription.png", "image/png")
        );

        expect(
            screen.getByText("prescription.png")
        ).toBeInTheDocument();
    });

    test("rejects an unsupported prescription file type", async () => {
        render(<UploadPrescription />);

        selectPrescription(
            createFile("document.txt", "text/plain")
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Choose a PDF, JPEG, or PNG file."
        );

        expect(
            screen.queryByText("document.txt")
        ).not.toBeInTheDocument();
    });

    test("rejects a prescription larger than 10 MB", async () => {
        render(<UploadPrescription />);

        selectPrescription(
            createFile(
                "large.pdf",
                "application/pdf",
                10 * 1024 * 1024 + 1
            )
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Prescription file must be 10 MB or smaller."
        );
    });

    test("accepts a prescription exactly 10 MB", () => {
        render(<UploadPrescription />);

        selectPrescription(
            createFile(
                "large.pdf",
                "application/pdf",
                10 * 1024 * 1024
            )
        );

        expect(
            screen.getByText("large.pdf")
        ).toBeInTheDocument();
    });

    test("removes the selected prescription", () => {
        render(<UploadPrescription />);

        selectPrescription(createFile());

        expect(
            screen.getByText("prescription.pdf")
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole("button", {
                name: /delete selected file/i,
            })
        );

        expect(
            screen.queryByText("prescription.pdf")
        ).not.toBeInTheDocument();
    });

    test("accepts a valid MP4 video", () => {
        render(<UploadPrescription />);

        selectVideo(
            createFile("proof.mp4", "video/mp4")
        );

        expect(
            screen.getByText("proof.mp4")
        ).toBeInTheDocument();
    });

    test("accepts a valid WebM video", () => {
        render(<UploadPrescription />);

        selectVideo(
            createFile("proof.webm", "video/webm")
        );

        expect(
            screen.getByText("proof.webm")
        ).toBeInTheDocument();
    });

    test("rejects an unsupported video type", async () => {
        render(<UploadPrescription />);

        selectVideo(
            createFile("proof.mov", "video/quicktime")
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Choose an MP4 or WebM video."
        );

        expect(
            screen.queryByText("proof.mov")
        ).not.toBeInTheDocument();
    });

    test("rejects a video larger than 15 MB", async () => {
        render(<UploadPrescription />);

        selectVideo(
            createFile(
                "large.mp4",
                "video/mp4",
                15 * 1024 * 1024 + 1
            )
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Video proof must be 15 MB or smaller."
        );
    });

    test("accepts a video exactly 15 MB", () => {
        render(<UploadPrescription />);

        selectVideo(
            createFile(
                "large.mp4",
                "video/mp4",
                15 * 1024 * 1024
            )
        );

        expect(
            screen.getByText("large.mp4")
        ).toBeInTheDocument();
    });

    test("removes the selected video proof", () => {
        render(<UploadPrescription />);

        selectVideo(
            createFile("proof.mp4", "video/mp4")
        );

        expect(
            screen.getByText("proof.mp4")
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole("button", {
                name: /remove video proof/i,
            })
        );

        expect(
            screen.queryByText("proof.mp4")
        ).not.toBeInTheDocument();
    });

    test("keeps submit disabled until both files are selected", () => {
        render(<UploadPrescription />);

        const submitButton = screen.getByRole("button", {
            name: /submit prescription/i,
        });

        expect(submitButton).toBeDisabled();

        selectPrescription(createFile());

        expect(submitButton).toBeDisabled();

        selectVideo(
            createFile("proof.mp4", "video/mp4")
        );

        expect(submitButton).toBeEnabled();
    });

    test("uploads prescription and video successfully", async () => {
        render(<UploadPrescription />);

        selectBothFiles();

        fireEvent.click(
            screen.getByRole("button", {
                name: /submit prescription/i,
            })
        );

        await waitFor(() => {
            expect(uploadPrescription).toHaveBeenCalledTimes(1);
        });

        const [prescriptionFile, videoFile] =
            uploadPrescription.mock.calls[0];

        expect(prescriptionFile.name).toBe("prescription.pdf");
        expect(videoFile.name).toBe("proof.mp4");

        expect(
            await screen.findByText("prescription.pdf")
        ).toBeInTheDocument();

        expect(
            screen.getByText(/OCR: completed/i)
        ).toBeInTheDocument();

        expect(window.alert).toHaveBeenCalledWith(
            "Prescription uploaded. A pharmacist will review it before product recommendations are sent."
        );

        expect(
            screen.getByRole("button", {
                name: /submit prescription/i,
            })
        ).toBeDisabled();
    });

    test("shows manual review message when OCR is not completed", async () => {
        uploadPrescription.mockResolvedValue({
            id: 102,
            filename: "manual-review.pdf",
            ocr_status: "pending",
        });

        render(<UploadPrescription />);

        selectBothFiles();

        fireEvent.click(
            screen.getByRole("button", {
                name: /submit prescription/i,
            })
        );

        await waitFor(() => {
            expect(window.alert).toHaveBeenCalledWith(
                "Prescription uploaded for manual review. Local OCR could not read this file."
            );
        });
    });

    test("shows an error when upload fails", async () => {
        uploadPrescription.mockRejectedValue(
            new Error("Upload failed")
        );

        render(<UploadPrescription />);

        selectBothFiles();

        fireEvent.click(
            screen.getByRole("button", {
                name: /submit prescription/i,
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent("Upload failed");

        expect(
            screen.getByRole("button", {
                name: /submit prescription/i,
            })
        ).toBeEnabled();
    });

    test("uses fallback error message when upload error has no message", async () => {
        uploadPrescription.mockRejectedValue({});

        getApiErrorMessage.mockReturnValue(
            "Unable to upload prescription. Please try again."
        );

        render(<UploadPrescription />);

        selectBothFiles();

        fireEvent.click(
            screen.getByRole("button", {
                name: /submit prescription/i,
            })
        );

        expect(
            await screen.findByRole("alert")
        ).toHaveTextContent(
            "Unable to upload prescription. Please try again."
        );
    });

    test("does not upload when no files are selected", async () => {
        render(<UploadPrescription />);

        // The UI button is disabled, so invoke the handler through
        // the component's normal user-facing controls only.
        expect(
            screen.getByRole("button", {
                name: /submit prescription/i,
            })
        ).toBeDisabled();

        expect(uploadPrescription).not.toHaveBeenCalled();
    });

    test("shows uploading text while the request is pending", async () => {
        let resolveUpload;

        uploadPrescription.mockReturnValue(
            new Promise((resolve) => {
                resolveUpload = resolve;
            })
        );

        render(<UploadPrescription />);

        selectBothFiles();

        fireEvent.click(
            screen.getByRole("button", {
                name: /submit prescription/i,
            })
        );

        expect(
            await screen.findByRole("button", {
                name: /uploading/i,
            })
        ).toBeDisabled();

        resolveUpload(mockPrescription);

        await waitFor(() => {
            expect(
                screen.getByRole("button", {
                    name: /submit prescription/i,
                })
            ).toBeDisabled();
        });
    });
});
