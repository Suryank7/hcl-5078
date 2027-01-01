package com.hcl.solid.machines;

public final class OfficeMultifunctionMachine implements Printable, Scannable, Faxable {
    @Override
    public void print(String document) {
        requireDocument(document);
        System.out.println("Printing: " + document);
    }

    @Override
    public void scan(String document) {
        requireDocument(document);
        System.out.println("Scanning: " + document);
    }

    @Override
    public void fax(String document, String recipient) {
        requireDocument(document);
        if (recipient == null || recipient.isBlank()) {
            throw new IllegalArgumentException("Fax recipient is required.");
        }
        System.out.printf("Faxing %s to %s%n", document, recipient);
    }

    private static void requireDocument(String document) {
        if (document == null || document.isBlank()) {
            throw new IllegalArgumentException("Document must not be blank.");
        }
    }
}
