/**
 * Migration: create all OpenJob V1 tables.
 *
 * Jalankan dengan:
 *   npm run migrate
 *
 * ID menggunakan UUID dan dibuat dari aplikasi (src/utils/id.js),
 * sehingga migration ini tidak bergantung pada extension pgcrypto.
 */
exports.up = (pgm) => {
  pgm.createTable('users', {
    id: { type: 'uuid', primaryKey: true },
    name: { type: 'varchar(255)', notNull: true },
    email: { type: 'varchar(320)', notNull: true, unique: true },
    password: { type: 'text', notNull: true },
    role: { type: 'varchar(50)', notNull: true, default: 'user' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.createTable('companies', {
    id: { type: 'uuid', primaryKey: true },
    name: { type: 'varchar(255)', notNull: true },
    location: { type: 'text', notNull: true },
    description: { type: 'text' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.createTable('categories', {
    id: { type: 'uuid', primaryKey: true },
    name: { type: 'varchar(255)', notNull: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.createTable('jobs', {
    id: { type: 'uuid', primaryKey: true },
    company_id: {
      type: 'uuid',
      notNull: true,
      references: 'companies',
      onDelete: 'CASCADE',
    },
    category_id: {
      type: 'uuid',
      notNull: true,
      references: 'categories',
      onDelete: 'CASCADE',
    },
    title: { type: 'varchar(255)', notNull: true },
    description: { type: 'text', notNull: true },
    job_type: { type: 'varchar(100)', notNull: true },
    experience_level: { type: 'varchar(100)', notNull: true },
    location_type: { type: 'varchar(100)', notNull: true },
    location_city: { type: 'varchar(255)' },
    salary_min: { type: 'numeric(16, 2)' },
    salary_max: { type: 'numeric(16, 2)' },
    is_salary_visible: { type: 'boolean', notNull: true, default: false },
    status: { type: 'varchar(20)', notNull: true, default: 'open' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.addConstraint('jobs', 'jobs_status_check', {
    check: "status IN ('open', 'close')",
  });
  pgm.addConstraint('jobs', 'jobs_salary_min_check', {
    check: 'salary_min IS NULL OR salary_min >= 0',
  });
  pgm.addConstraint('jobs', 'jobs_salary_max_check', {
    check: 'salary_max IS NULL OR salary_max >= COALESCE(salary_min, 0)',
  });

  pgm.createTable('applications', {
    id: { type: 'uuid', primaryKey: true },
    user_id: {
      type: 'uuid',
      notNull: true,
      references: 'users',
      onDelete: 'CASCADE',
    },
    job_id: {
      type: 'uuid',
      notNull: true,
      references: 'jobs',
      onDelete: 'CASCADE',
    },
    status: { type: 'varchar(20)', notNull: true, default: 'pending' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.addConstraint('applications', 'applications_status_check', {
    check: "status IN ('pending', 'accepted', 'rejected')",
  });
  pgm.addConstraint('applications', 'applications_user_id_job_id_unique', {
    unique: ['user_id', 'job_id'],
  });

  pgm.createTable('bookmarks', {
    id: { type: 'uuid', primaryKey: true },
    user_id: {
      type: 'uuid',
      notNull: true,
      references: 'users',
      onDelete: 'CASCADE',
    },
    job_id: {
      type: 'uuid',
      notNull: true,
      references: 'jobs',
      onDelete: 'CASCADE',
    },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.addConstraint('bookmarks', 'bookmarks_user_id_job_id_unique', {
    unique: ['user_id', 'job_id'],
  });

  pgm.createTable('authentications', {
    id: { type: 'uuid', primaryKey: true },
    token: { type: 'text', notNull: true, unique: true },
    user_id: {
      type: 'uuid',
      notNull: true,
      references: 'users',
      onDelete: 'CASCADE',
    },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.createIndex('jobs', 'company_id');
  pgm.createIndex('jobs', 'category_id');
  pgm.createIndex('applications', 'user_id');
  pgm.createIndex('applications', 'job_id');
  pgm.createIndex('bookmarks', 'user_id');
  pgm.createIndex('bookmarks', 'job_id');
  pgm.createIndex('authentications', 'user_id');
};

exports.down = (pgm) => {
  pgm.dropTable('authentications');
  pgm.dropTable('bookmarks');
  pgm.dropTable('applications');
  pgm.dropTable('jobs');
  pgm.dropTable('categories');
  pgm.dropTable('companies');
  pgm.dropTable('users');
};
