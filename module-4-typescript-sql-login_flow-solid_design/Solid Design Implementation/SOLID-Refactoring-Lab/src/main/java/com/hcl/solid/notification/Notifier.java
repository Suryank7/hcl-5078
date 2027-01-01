package com.hcl.solid.notification;

import com.hcl.solid.user.User;

/** Notification port. New channels implement this interface without changing UserService. */
@FunctionalInterface
public interface Notifier {
    void notifyUser(User user);
}
