export enum TransactionType {
  WITHDRAWL = 'WITHDRAWL',
  DEPOSIT = 'DEPOSIT',
}

export enum BalanceChangedStatus {
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum EventNameEnum {
  TransactionSaved = 'TransactionSaved',
  BalanceChanged = 'BalanceChanged',
}

// Transaction -> Account
export type EventTransactionSavedData = {
  userId: string;
  amount: string; // в копейках, всегда положительное число
  transactionId: string;
  transactionType: TransactionType;
};

// Account -> Transaction
export type EventBalanceChangedData = {
  transactionId: string;
  status: BalanceChangedStatus;
};
