import { TransactionRepository } from './transaction.repository';
import { TransactionStatus, TransactionType } from './transaction.types';

describe('TransactionRepository', () => {
  let repo: TransactionRepository;
  let qb: any;
  const orm: any = { save: jest.fn(), update: jest.fn(), findOneBy: jest.fn(), createQueryBuilder: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    qb = {
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 't1' }], 1]),
    };
    orm.createQueryBuilder.mockReturnValue(qb);
    repo = new TransactionRepository(orm);
  });

  it('createTransaction saves the entity', async () => {
    orm.save.mockResolvedValue({ id: 't1' });
    expect(await repo.createTransaction({ userId: 'u' })).toEqual({ id: 't1' });
    expect(orm.save).toHaveBeenCalledWith({ userId: 'u' });
  });

  it('updateStatus updates only the status field', async () => {
    await repo.updateStatus('t1', TransactionStatus.FAILED);
    expect(orm.update).toHaveBeenCalledWith({ id: 't1' }, { status: TransactionStatus.FAILED });
  });

  it('findById searches by id', async () => {
    await repo.findById('t1');
    expect(orm.findOneBy).toHaveBeenCalledWith({ id: 't1' });
  });

  it('findByParams without filters adds no conditions, only ordering', async () => {
    const res = await repo.findByParams({});
    expect(qb.andWhere).not.toHaveBeenCalled();
    expect(qb.orderBy).toHaveBeenCalledWith('transaction.createdAt', 'DESC');
    expect(res).toEqual({ items: [{ id: 't1' }], total: 1 });
  });

  it('findByParams applies every filter and pagination', async () => {
    await repo.findByParams({
      userIds: ['u'], ids: ['t'], type: TransactionType.DEPOSIT,
      status: TransactionStatus.COMPLETED, take: 20, skip: 40,
    });
    expect(qb.andWhere).toHaveBeenCalledTimes(4);
    expect(qb.andWhere).toHaveBeenCalledWith('transaction.userId in (:...userIds)', { userIds: ['u'] });
    expect(qb.andWhere).toHaveBeenCalledWith('transaction.type = :type', { type: TransactionType.DEPOSIT });
    expect(qb.andWhere).toHaveBeenCalledWith('transaction.status = :status', { status: TransactionStatus.COMPLETED });
    expect(qb.take).toHaveBeenCalledWith(20);
    expect(qb.skip).toHaveBeenCalledWith(40);
  });

  it('empty arrays are ignored', async () => {
    await repo.findByParams({ userIds: [], ids: [] });
    expect(qb.andWhere).not.toHaveBeenCalled();
  });
});
