package com.hcl.solid.user;

/** Persistence boundary; implementations can use a database or another store. */
public interface UserRepository {
    void save(User user);
}
