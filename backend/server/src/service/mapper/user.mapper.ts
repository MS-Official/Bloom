import { User } from '../../domain/user.entity';
import { UserDTO } from '../dto/user.dto';

/**
 * An User mapper object.
 */
export class UserMapper {
  static fromDTOtoEntity(userDTO: UserDTO): User;
  static fromDTOtoEntity(userDTO: UserDTO | null | undefined): User | undefined;
  static fromDTOtoEntity(userDTO: UserDTO | null | undefined): User | undefined {
    if (!userDTO) {
      return undefined;
    }
    return Object.assign(new User(), userDTO);
  }

  static fromEntityToDTO(user: User): UserDTO;
  static fromEntityToDTO(user: User | null | undefined): UserDTO | undefined;
  static fromEntityToDTO(user: User | null | undefined): UserDTO | undefined {
    if (!user) {
      return undefined;
    }
    return Object.assign(new UserDTO(), user);
  }
}
