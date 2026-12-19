export type VerificationParams = { login: string; password: string };

export type GetUsersByFiltersParam = {
  userIds?: string[];
  phones?: string[];
  login?: string;
};

export type GetUsersResponse = {
  items: {
    userId: string;
    login: string;
    phone: string;
    firstName: string;
    lastName: string;
  }[];
  total: number;
};
