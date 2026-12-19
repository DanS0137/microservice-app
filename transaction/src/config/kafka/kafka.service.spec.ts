import { of } from 'rxjs';
import { KafkaService } from './kafka.service';

describe('KafkaService', () => {
  it('emits the event data to the topic named by eventName', async () => {
    const client = { emit: jest.fn().mockReturnValue(of(undefined)) };
    const service = new KafkaService(client as any);

    await service.produce({ eventName: 'TransactionSaved', data: { id: 1 } });

    expect(client.emit).toHaveBeenCalledWith('TransactionSaved', { id: 1 });
  });
});
