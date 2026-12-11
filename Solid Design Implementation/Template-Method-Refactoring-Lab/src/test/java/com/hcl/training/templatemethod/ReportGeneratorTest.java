package com.hcl.training.templatemethod;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ReportGeneratorTest {
    @TempDir
    Path temporaryDirectory;

    @Test
    void pdfAndCsvUseTheSameTemplateStepOrder() throws IOException {
        List<String> pdfSteps = new ArrayList<>();
        List<String> csvSteps = new ArrayList<>();

        Path pdf = new PdfReport(ReportDataSource.sample(), temporaryDirectory.resolve("pdf"), pdfSteps::add)
                .generate();
        Path csv = new CsvReport(ReportDataSource.sample(), temporaryDirectory.resolve("csv"), csvSteps::add)
                .generate();

        List<String> expected = List.of("fetchData()", "format()", "save()");
        assertEquals(expected, pdfSteps);
        assertEquals(expected, csvSteps);
        assertTrue(Files.exists(pdf));
        assertTrue(Files.exists(csv));
    }

    @Test
    void pdfOutputHasPdfHeaderAndEndMarker() throws IOException {
        Path pdf = new PdfReport(ReportDataSource.sample(), temporaryDirectory).generate();
        byte[] bytes = Files.readAllBytes(pdf);
        String content = new String(bytes, StandardCharsets.ISO_8859_1);

        assertTrue(content.startsWith("%PDF-1.4"));
        assertTrue(content.endsWith("%%EOF\n"));
        assertTrue(content.contains("Aarav Sharma"));
    }

    @Test
    void csvOutputContainsHeaderAndAllSampleRows() throws IOException {
        Path csv = new CsvReport(ReportDataSource.sample(), temporaryDirectory).generate();
        String content = Files.readString(csv);

        assertTrue(content.startsWith("Employee ID,Employee Name,Department,Monthly Salary"));
        assertTrue(content.contains("E-101,Aarav Sharma,Engineering,85000.00"));
        assertTrue(content.contains("E-103,Kabir Singh,Finance,91000.00"));
    }

    @Test
    void defaultEmailHookDoesNothing() throws IOException {
        List<String> steps = new ArrayList<>();
        new CsvReport(ReportDataSource.sample(), temporaryDirectory, steps::add).generate();

        assertEquals(List.of("fetchData()", "format()", "save()"), steps);
        assertFalse(steps.stream().anyMatch(step -> step.startsWith("sendEmail")));
    }

    @Test
    void overriddenEmailHookRunsAfterSave() throws IOException {
        List<String> steps = new ArrayList<>();
        Path output = new EmailEnabledCsvReport(ReportDataSource.sample(), temporaryDirectory, steps::add)
                .generate();

        assertEquals("fetchData()", steps.get(0));
        assertEquals("format()", steps.get(1));
        assertEquals("save()", steps.get(2));
        assertTrue(steps.get(3).startsWith("sendEmail() hook"));
        assertTrue(Files.exists(output));
    }

    @Test
    void generateIsFinalSoSubclassesCannotChangeTheTemplateSequence() throws NoSuchMethodException {
        assertTrue(java.lang.reflect.Modifier.isFinal(
                ReportGenerator.class.getMethod("generate").getModifiers()));
    }
}
