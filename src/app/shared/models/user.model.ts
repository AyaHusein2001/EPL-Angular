export type Role = 'administrator' | 'manager' | 'fan';

/** Roles a person can ask for when registering. Administrators exist only in the seed. */
export type RegistrationRole = Exclude<Role, 'administrator'>;

export type UserStatus = 'pending' | 'approved';

export type Gender = 'male' | 'female';

/** A user as the API returns it. The password hash never leaves the server. */
export interface User {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  /** Calendar date, `YYYY-MM-DD`. */
  birthDate: string;
  gender: Gender;
  city: string;
  address?: string;
  email: string;
  role: Role;
  status: UserStatus;
}

/** What a person sends to register. */
export interface Registration extends Omit<User, 'id' | 'role' | 'status'> {
  password: string;
  role: RegistrationRole;
}
