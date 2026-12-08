/**
 * Repository Pattern + Interface Segregation Principle (ISP) +
 * Dependency Inversion Principle (DIP).
 * Services depend on these abstractions instead of concrete Prisma calls.
 */
export interface IReadRepository<TEntity, TId> {
  findAll(): Promise<TEntity[]>;
  findById(id: TId): Promise<TEntity | null>;
}

export interface IWriteRepository<TEntity, TId, TCreateInput, TUpdateInput> {
  create(data: TCreateInput): Promise<TEntity>;
  update(id: TId, data: TUpdateInput): Promise<TEntity>;
  delete(id: TId): Promise<void>;
}

export interface IRepository<TEntity, TId, TCreateInput, TUpdateInput>
  extends IReadRepository<TEntity, TId>,
    IWriteRepository<TEntity, TId, TCreateInput, TUpdateInput> {}
