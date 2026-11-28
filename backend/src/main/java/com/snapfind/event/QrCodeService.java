package com.snapfind.event;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.WriterException;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Generates a QR code for an event's guest-facing URL and stores it on disk
 * (swap the write step for an S3/MinIO upload in production).
 */
@Service
public class QrCodeService {

    private static final int QR_SIZE = 512;

    @Value("${app.storage.qr-output-dir:./storage/qr}")
    private String qrOutputDir;

    public String generateAndStore(String eventCustomUrl, String guestFacingUrl) {
        try {
            QRCodeWriter writer = new QRCodeWriter();
            BitMatrix matrix = writer.encode(guestFacingUrl, BarcodeFormat.QR_CODE, QR_SIZE, QR_SIZE);

            Path outputDir = Path.of(qrOutputDir);
            Files.createDirectories(outputDir);

            Path outputPath = outputDir.resolve(eventCustomUrl + ".png");
            MatrixToImageWriter.writeToPath(matrix, "PNG", outputPath);

            // Also mirror to frontend/public/qr so Vite dev server can serve it directly
            try {
                Path frontendDir = Path.of("../frontend/public/qr");
                if (Files.exists(frontendDir.getParent())) {
                    Files.createDirectories(frontendDir);
                    MatrixToImageWriter.writeToPath(matrix, "PNG", frontendDir.resolve(eventCustomUrl + ".png"));
                }
            } catch (Exception ignored) {
            }

            return outputPath.toString();
        } catch (WriterException | IOException e) {
            throw new IllegalStateException("Failed to generate QR code for event " + eventCustomUrl, e);
        }
    }
}
