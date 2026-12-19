import { UserRepository } from './user.repository';

describe('UserRepository', () => {
  let repo: UserRepository;
  const orm = {
    save: jest.fn(), findOneBy: jest.fn(), findAndCount: jest.fn(),
    exist: jest.fn(), update: jest.fn(), manager: { name: 'manager' },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    repo = new UserRepository(orm as any);
  });

  it('findById ignores deleted users', async () => {
    await repo.findById('u1');
    expect(orm.findOneBy).toHaveBeenCalledWith({ userId: 'u1', isDeleted: false });
  });

  it('findByLogin ignores deleted users', async () => {
    await repo.findByLogin('petr');
    expect(orm.findOneBy).toHaveBeenCalledWith({ login: 'petr', isDeleted: false });
  });

  it('findByFilters without filters only excludes deleted users', async () => {
    orm.findAndCount.mockResolvedValue([[], 0]);
    await repo.findByFilters({});
    expect(orm.findAndCount).toHaveBeenCalledWith({ where: { isDeleted: false } });
  });

  it('findByFilters builds conditions from userIds, phones and login', async () => {
    orm.findAndCount.mockResolvedValue([[], 0]);
    await repo.findByFilters({ userIds: ['a'], phones: ['1'], login: 'petr' });
    const { where } = orm.findAndCount.mock.calls[0][0];
    expect(where.isDeleted).toBe(false);
    expect(where.login).toBe('petr');
    expect(where.userId).toBeDefined();
    expect(where.phone).toBeDefined();
  });

  it('checkExistUser searches by login OR phone among active users', async () => {
    orm.exist.mockResolvedValue(true);
    expect(await repo.checkExistUser({ login: 'petr', phone: '9' })).toBe(true);
    expect(orm.exist).toHaveBeenCalledWith({
      where: [{ login: 'petr', isDeleted: false }, { phone: '9', isDeleted: false }],
    });
  });

  it('deleteUser is a soft delete', async () => {
    await repo.deleteUser('u1');
    expect(orm.update).toHaveBeenCalledWith({ userId: 'u1' }, { isDeleted: true });
  });

  it('save and manager are passed through to TypeORM', async () => {
    await repo.save({ login: 'x' });
    expect(orm.save).toHaveBeenCalledWith({ login: 'x' });
    expect(repo.manager).toBe(orm.manager);
  });
});
