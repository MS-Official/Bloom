import { Logger } from '@nestjs/common';
import { MigrationInterface, QueryRunner } from 'typeorm';

import { Authority } from '../domain/authority.entity';
import { User } from '../domain/user.entity';
import { transformPassword } from '../security';

export class SeedUsersRoles1570200490072 implements MigrationInterface {
  private readonly logger = new Logger('SeedUsersRoles');

  role1: Authority = { name: 'ROLE_ADMIN' };

  role2: Authority = { name: 'ROLE_USER' };

  user1: User = {
    login: 'system',
    password: process.env.SEED_SYSTEM_PASSWORD || 'system',
    firstName: 'System',
    lastName: 'System',
    email: 'system@localhost.it',
    imageUrl: '',
    activated: true,
    langKey: 'en',
    createdBy: 'system',
    lastModifiedBy: 'system',
  };

  user2: User = {
    login: 'anonymoususer',
    password: process.env.SEED_ANONYMOUS_PASSWORD || 'anonymoususer',
    firstName: 'Anonymous',
    lastName: 'User',
    email: 'anonymoususer@localhost.it',
    imageUrl: '',
    activated: true,
    langKey: 'en',
    createdBy: 'system',
    lastModifiedBy: 'system',
  };

  user3: User = {
    login: 'admin',
    password: process.env.SEED_ADMIN_PASSWORD || 'admin',
    firstName: 'Administrator',
    lastName: 'Administrator',
    email: 'admin@localhost.it',
    imageUrl: '',
    activated: true,
    langKey: 'en',
    createdBy: 'system',
    lastModifiedBy: 'system',
  };

  user4: User = {
    login: 'user',
    password: process.env.SEED_USER_PASSWORD || 'user',
    firstName: 'User',
    lastName: 'User',
    email: 'user@localhost.it',
    imageUrl: '',
    activated: true,
    langKey: 'en',
    createdBy: 'system',
    lastModifiedBy: 'system',
  };

  public async up(queryRunner: QueryRunner): Promise<any> {
    const authorityRepository = queryRunner.manager.getRepository('jhi_authority');

    const adminRole = await authorityRepository.save(this.role1);
    const userRole = await authorityRepository.save(this.role2);

    const seedUsers = [this.user1, this.user2, this.user3, this.user4];
    const usersToCreate =
      process.env.BACKEND_ENV === 'prod'
        ? seedUsers.filter(user => {
            const trimmed = user.password?.trim();
            return !!trimmed && trimmed !== user.login;
          })
        : seedUsers;
    if (usersToCreate.length === 0) {
      this.logger.warn('No production seed passwords were configured. Only authorities were seeded.');
      return;
    }

    const userRepository = queryRunner.manager.getRepository('jhi_user');

    this.user1.authorities = [adminRole, userRole];
    this.user3.authorities = [adminRole, userRole];
    this.user4.authorities = [userRole];

    const users = await Promise.all(usersToCreate.map(user => transformPassword({ ...user })));

    await userRepository.save(users);
  }

  // eslint-disable-next-line
  public async down(queryRunner: QueryRunner): Promise<any> {}
}
