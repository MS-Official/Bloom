import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindManyOptions, FindOneOptions, Repository } from 'typeorm';

import { User } from '../domain/user.entity';
import { transformPassword } from '../security';

import { UserDTO } from './dto/user.dto';
import { UserMapper } from './mapper/user.mapper';

const relations = { authorities: true } as const;

@Injectable()
export class UserService {
  constructor(@InjectRepository(User) private userRepository: Repository<User>) {}

  async findById(id: number): Promise<UserDTO | undefined> {
    const result = await this.userRepository.findOneBy({ id });
    return UserMapper.fromEntityToDTO(this.flatAuthorities(result));
  }

  async findByFields(options: FindOneOptions<UserDTO>): Promise<UserDTO | undefined> {
    const result = await this.userRepository.findOne({ ...options, relations });
    return UserMapper.fromEntityToDTO(this.flatAuthorities(result));
  }

  async find(options: FindManyOptions<UserDTO>): Promise<UserDTO | undefined> {
    const result = await this.userRepository.findOne(options);
    return UserMapper.fromEntityToDTO(this.flatAuthorities(result));
  }

  async findAndCount(options: FindManyOptions<UserDTO>): Promise<[UserDTO[], number]> {
    const resultList = await this.userRepository.findAndCount({ ...options, relations });
    const usersDTO: UserDTO[] = [];
    if (resultList && resultList[0]) {
      resultList[0].forEach(user => usersDTO.push(UserMapper.fromEntityToDTO(this.flatAuthorities(user))));
      resultList[0] = usersDTO;
    }
    return resultList;
  }

  async save(userDTO: UserDTO, creator?: string, updatePassword = false): Promise<UserDTO> {
    const user = this.convertInAuthorities(UserMapper.fromDTOtoEntity(userDTO));
    if (updatePassword) {
      await transformPassword(user);
    }
    if (creator) {
      if (!user.createdBy) {
        user.createdBy = creator;
      }
      user.lastModifiedBy = creator;
    }
    const result = await this.userRepository.save(user);
    return UserMapper.fromEntityToDTO(this.flatAuthorities(result));
  }

  async update(userDTO: UserDTO, updater?: string): Promise<UserDTO> {
    return this.save(userDTO, updater);
  }

  async delete(userDTO: UserDTO): Promise<UserDTO | undefined> {
    const user = UserMapper.fromDTOtoEntity(userDTO);
    const result = await this.userRepository.remove(user);
    return UserMapper.fromEntityToDTO(result);
  }

  private flatAuthorities<T extends User | null>(user: T): T {
    if (user && user.authorities) {
      const authorities: string[] = [];
      user.authorities.forEach((authority: { name: string }) => authorities.push(authority.name));
      user.authorities = authorities as any[];
    }
    return user;
  }

  private convertInAuthorities(user: any): User {
    if (user && user.authorities) {
      const authorities: any[] = [];
      user.authorities.forEach((authority: string) => authorities.push({ name: authority }));
      user.authorities = authorities;
    }
    return user;
  }
}
