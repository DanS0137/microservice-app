import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'user' })
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  userId: string;

  @Column('varchar', { length: 20, nullable: false, unique: true })
  login: string;

  @Column('varchar', { length: 20, nullable: false })
  phone: string;

  @Column('varchar', { nullable: false })
  email: string;

  @Column('varchar')
  firstName: string;

  @Column('varchar')
  lastName: string;

  @Column('varchar', { nullable: true })
  middleName?: string;

  @Column('varchar')
  passwordHash: string;

  @Column('varchar')
  passwordSalt: string;

  @Column('varchar', { comment: 'Баланс в копейках', nullable: false, default: '0' })
  balance: string;

  @Column('boolean', { comment: 'Удалён ли аккаунт', nullable: false, default: false })
  isDeleted: boolean;
}
