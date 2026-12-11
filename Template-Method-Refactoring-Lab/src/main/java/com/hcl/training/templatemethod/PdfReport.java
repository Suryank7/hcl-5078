package com.hcl.training.templatemethod;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

/** PDF implementation. It writes a small, valid one-page PDF without dependencies. */
public class PdfReport extends ReportGenerator {
    public PdfReport(ReportDataSource dataSource, Path outputDirectory) {
        super(dataSource, outputDirectory);
    }

    public PdfReport(ReportDataSource dataSource, Path outputDirectory, Consumer<String> logger) {
        super(dataSource, outputDirectory, logger);
    }

    @Override
    protected String format(List<ReportRecord> records) {
        StringBuilder text = new StringBuilder("Employee Salary Report\n");
        text.append("Employee ID | Employee Name | Department | Monthly Salary\n");
        for (ReportRecord record : records) {
            text.append(record.employeeId()).append(" | ")
                    .append(record.employeeName()).append(" | ")
                    .append(record.department()).append(" | ")
                    .append(record.monthlySalary().toPlainString())
                    .append('\n');
        }
        return text.toString();
    }

    @Override
    protected Path save(String formattedReport) throws IOException {
        Files.createDirectories(outputDirectory());
        Path outputFile = resolveOutputFile("employee-report.pdf");
        Files.write(outputFile, createPdfBytes(formattedReport));
        return outputFile;
    }

    private static byte[] createPdfBytes(String text) {
        List<String> lines = text.lines().toList();
        StringBuilder stream = new StringBuilder("BT\n/F1 10 Tf\n50 750 Td\n");
        boolean firstLine = true;
        for (String line : lines) {
            if (!firstLine) {
                stream.append("0 -16 Td\n");
            }
            stream.append('(').append(escapePdfText(line)).append(") Tj\n");
            firstLine = false;
        }
        stream.append("ET\n");
        byte[] streamBytes = stream.toString().getBytes(StandardCharsets.ISO_8859_1);

        List<byte[]> objects = new ArrayList<>();
        objects.add(ascii("<< /Type /Catalog /Pages 2 0 R >>"));
        objects.add(ascii("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
        objects.add(ascii("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
                + "/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>"));
        objects.add(ascii("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"));

        byte[] streamPrefix = ascii("<< /Length " + streamBytes.length + " >>\nstream\n");
        byte[] streamSuffix = ascii("endstream");
        byte[] streamObject = new byte[streamPrefix.length + streamBytes.length + streamSuffix.length];
        System.arraycopy(streamPrefix, 0, streamObject, 0, streamPrefix.length);
        System.arraycopy(streamBytes, 0, streamObject, streamPrefix.length, streamBytes.length);
        System.arraycopy(streamSuffix, 0, streamObject, streamPrefix.length + streamBytes.length, streamSuffix.length);
        objects.add(streamObject);

        java.io.ByteArrayOutputStream pdf = new java.io.ByteArrayOutputStream();
        write(pdf, ascii("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n"));
        long[] offsets = new long[objects.size() + 1];
        for (int i = 0; i < objects.size(); i++) {
            offsets[i + 1] = pdf.size();
            write(pdf, ascii((i + 1) + " 0 obj\n"));
            write(pdf, objects.get(i));
            write(pdf, ascii("\nendobj\n"));
        }
        long xrefOffset = pdf.size();
        write(pdf, ascii("xref\n0 " + offsets.length + "\n"));
        write(pdf, ascii("0000000000 65535 f \n"));
        for (int i = 1; i < offsets.length; i++) {
            write(pdf, ascii(String.format("%010d 00000 n \n", offsets[i])));
        }
        write(pdf, ascii("trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\n"));
        write(pdf, ascii("startxref\n" + xrefOffset + "\n%%EOF\n"));
        return pdf.toByteArray();
    }

    private static String escapePdfText(String text) {
        StringBuilder escaped = new StringBuilder();
        for (char character : text.toCharArray()) {
            if (character == '\\' || character == '(' || character == ')') {
                escaped.append('\\');
            }
            // Helvetica's built-in encoding is intentionally kept to printable ASCII.
            escaped.append(character >= 32 && character <= 126 ? character : '?');
        }
        return escaped.toString();
    }

    private static byte[] ascii(String value) {
        return value.getBytes(StandardCharsets.ISO_8859_1);
    }

    private static void write(java.io.ByteArrayOutputStream output, byte[] bytes) {
        output.writeBytes(bytes);
    }
}
