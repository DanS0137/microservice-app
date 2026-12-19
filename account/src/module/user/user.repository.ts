import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, In, Repository } from 'typeorm';
import { UserEntity } from './entities/user.entity';
import { GetUsersQueryDto } from './dto/get-users.dto';

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly repo: Repository<UserEntity>,
  ) {}

  save<T extends DeepPartial<UserEntity>>(entity: T) {
    return this.repo.save(entity);
  }

  findById(userId: string) {
    return this.repo.findOneBy({ userId, isDeleted: false });
  }

  findByLogin(login: string) {
    return this.repo.findOneBy({ login, isDeleted: false });
  }

  async findByFilters(f: GetUsersQueryDto): Promise<[UserEntity[], number]> {
    const where: Record<string, unknown> = { isDeleted: false };
    if (f.userIds?.length) where.userId = In(f.userIds);
    if (f.phones?.length) where.phone = In(f.phones);
    if (f.login) where.login = f.login;
    return this.repo.findAndCount({ where });
  }

  checkExistUser({ login, phone }: { login: string; phone: string }) {
    return this.repo.exist({
      where: [
        { login, isDeleted: false },
        { phone, isDeleted: false },
      ],
    });
  }

  // мягкое удаление: транзакции ссылаются на userId, поэтому строку не стираем
  async deleteUser(userId: string): Promise<void> {
    await this.repo.update({ userId }, { isDeleted: true });
  }

  get manager() {
    return this.repo.manager;
  }
}
