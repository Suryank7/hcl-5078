package com.hcl2.BasicMockito;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MockitoConfigurationTests {

	@Mock
	private MessageSource messageSource;

	@InjectMocks
	private MessageService messageService;

	@Test
	void injectsMockAndSupportsStubbingAndVerification() {
		when(messageSource.load()).thenReturn("ready");

		assertEquals("ready", messageService.message());
		verify(messageSource).load();
	}

	private interface MessageSource {
		String load();
	}

	private static class MessageService {
		private final MessageSource messageSource;

		private MessageService(MessageSource messageSource) {
			this.messageSource = messageSource;
		}

		private String message() {
			return messageSource.load();
		}
	}
}
