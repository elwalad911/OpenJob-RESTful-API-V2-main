/**
 * Migration: OpenJob V2 - documents + jobs.owner_id.
 *
 * Jalankan dengan:
 *   npm run migrate
 *
 * ID tetap menggunakan UUID yang dibuat dari aplikasi (src/utils/id.js),
 * sehingga migration ini tidak bergantung pada extension pgcrypto.
 */
exports.up = (pgm) => {
  pgm.createTable('documents', {
    id: { type: 'uuid', primaryKey: true },
    user_id: {
      type: 'uuid',
      notNull: true,
      references: 'users',
      onDelete: 'CASCADE',
    },
    filename: { type: 'varchar(255)', notNull: true },
    original_name: { type: 'varchar(255)', notNull: true },
    mime_type: { type: 'varchar(100)', notNull: true },
    size: { type: 'integer', notNull: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.createIndex('documents', 'user_id');

  // Persiapan fitur RabbitMQ (Fase 3): pemilik lowongan.
  pgm.addColumn('jobs', {
    owner_id: {
      type: 'uuid',
      references: 'users',
      onDelete: 'SET NULL',
    },
  });

  pgm.createIndex('jobs', 'owner_id');
};

exports.down = (pgm) => {
  pgm.dropIndex('jobs', 'owner_id');
  pgm.dropColumn('jobs', 'owner_id');
  pgm.dropTable('documents');
};
