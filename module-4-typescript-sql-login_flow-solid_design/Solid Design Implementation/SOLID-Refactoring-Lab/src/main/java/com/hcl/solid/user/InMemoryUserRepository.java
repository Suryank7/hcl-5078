package com.hcl.solid.user;

import java.util.ArrayList;
import java.util.List;

/** Small in-memory repository used by the runnable lab example. */
public final class InMemoryUserRepository implements UserRepository {
    private final List<User> users = new ArrayList<>();

    @Override
    public void save(User user) {
        users.add(user);
    }

    public List<User> findAll() {
        return List.copyOf(users);
    }
}
