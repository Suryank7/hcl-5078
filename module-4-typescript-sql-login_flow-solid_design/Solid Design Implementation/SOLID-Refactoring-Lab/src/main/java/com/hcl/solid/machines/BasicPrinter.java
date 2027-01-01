package com.hcl.solid.machines;

public final class BasicPrinter implements Printable {
    @Override
    public void print(String document) {
        requireDocument(document);
        System.out.println("Printing: " + document);
    }

    private static void requireDocument(String document) {
        if (document == null || document.isBlank()) {
            throw new IllegalArgumentException("Document must not be blank.");
        }
    }
}
