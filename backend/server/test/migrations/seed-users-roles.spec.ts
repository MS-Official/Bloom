import { compare } from 'bcrypt';
import { QueryRunner } from 'typeorm';

import { User } from '../../src/domain/user.entity';
import { SeedUsersRoles1570200490072 } from '../../src/migrations/1570200490072-SeedUsersRoles';

describe('production seed accounts', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, BACKEND_ENV: 'prod' };
    delete process.env.SEED_ADMIN_PASSWORD;
    delete process.env.SEED_SYSTEM_PASSWORD;
    delete process.env.SEED_USER_PASSWORD;
    delete process.env.SEED_ANONYMOUS_PASSWORD;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it.each([undefined, 'admin', 'test-only-bootstrap-password'])(
    'uses only explicitly configured non-default passwords',
    async adminPassword => {
      if (adminPassword) {
        process.env.SEED_ADMIN_PASSWORD = adminPassword;
      }

      const authorities = { save: jest.fn((authority: unknown) => authority) };
      const accounts = { save: jest.fn((_users: User[]) => undefined) };
      const queryRunner = {
        manager: {
          getRepository: (name: string) => (name === 'jhi_authority' ? authorities : accounts),
        },
      } as unknown as QueryRunner;

      await new SeedUsersRoles1570200490072().up(queryRunner);

      expect(authorities.save).toHaveBeenCalledTimes(2);
      if (!adminPassword || adminPassword === 'admin') {
        expect(accounts.save).not.toHaveBeenCalled();
        return;
      }

      expect(accounts.save).toHaveBeenCalledTimes(1);
      const [users] = accounts.save.mock.calls[0];
      expect(users.map(user => user.login)).toEqual(['admin']);
      expect(users[0].password).not.toBe(adminPassword);
      await expect(compare(adminPassword, users[0].password)).resolves.toBe(true);
    },
  );
});
