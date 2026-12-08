package org.hcl2.testingbasics;

import org.junit.jupiter.api.Test;

import static org.skyscreamer.jsonassert.JSONAssert.assertEquals;

public class CalcTest {
    @Test
    public void sumtest(){
        Calc obj = new Calc();
        int result = obj.sum(12,12);
        assertEquals(24,expected);
    }
}
