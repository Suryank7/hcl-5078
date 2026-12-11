package com.hcl.solid;

import com.hcl.solid.notification.Notifier;
import com.hcl.solid.user.User;
import com.hcl.solid.user.UserRepository;
import com.hcl.solid.user.UserService;
import com.hcl.solid.user.UserValidator;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class UserServiceTest {
    @Test
    void registerValidatesSavesAndUsesInjectedFakeNotifier() {
        List<User> savedUsers = new ArrayList<>();
        List<User> notifiedUsers = new ArrayList<>();
        UserRepository repository = savedUsers::add;
        Notifier fakeNotifier = notifiedUsers::add;
        UserService service = new UserService(new UserValidator(), repository, fakeNotifier);
        User user = new User("Asha", "asha@example.com");

        service.register(user);

        assertEquals(List.of(user), savedUsers);
        assertEquals(List.of(user), notifiedUsers);
    }

    @Test
    void invalidUserIsNotSavedOrNotified() {
        List<User> savedUsers = new ArrayList<>();
        List<User> notifiedUsers = new ArrayList<>();
        UserService service = new UserService(new UserValidator(), savedUsers::add, notifiedUsers::add);

        assertThrows(IllegalArgumentException.class,
                () -> service.register(new User("", "not-an-email")));
        assertTrue(savedUsers.isEmpty());
        assertTrue(notifiedUsers.isEmpty());
    }
}
