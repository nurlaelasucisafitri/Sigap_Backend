<<<<<<< HEAD
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

export type SentimentLabel = 'positif' | 'netral' | 'negatif';

/**
 * Entity `AppReview` memetakan tabel `app_reviews`:
 * ulasan aplikasi dari pengguna mobile SIGAP beserta hasil analisis sentimen Hugging Face.
 */
=======
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Tabel `app_reviews`: ulasan pengguna aplikasi mobile beserta hasil analisis sentimen */
>>>>>>> 093575f (p3k dll)
@Entity('app_reviews')
export class AppReview {
  @PrimaryGeneratedColumn('uuid')
  id: string;

<<<<<<< HEAD
  @Index()
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  @Column({ type: 'varchar', length: 50 })
=======
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 100 })
>>>>>>> 093575f (p3k dll)
  feature: string;

  @Column({ type: 'int' })
  rating: number;

  @Column({ type: 'text' })
  content: string;

<<<<<<< HEAD
  @Index()
  @Column({ type: 'varchar', length: 20, default: 'netral' })
  sentiment: SentimentLabel;
=======
  @Column({ type: 'varchar', length: 10 })
  sentiment: string;
>>>>>>> 093575f (p3k dll)

  @Column({ type: 'double precision', default: 0 })
  confidence: number;

<<<<<<< HEAD
  @Column({ type: 'jsonb', default: () => `'{}'::jsonb` })
  scores: Record<string, number>;

  @Index()
  @Column({ name: 'needs_attention', type: 'boolean', default: false })
  needsAttention: boolean;

  @Column({ name: 'model_used', type: 'varchar', length: 120, default: 'fallback' })
=======
  @Column({ type: 'jsonb', default: {} })
  scores: Record<string, number>;

  @Column({ name: 'model_used', type: 'varchar', length: 150 })
>>>>>>> 093575f (p3k dll)
  modelUsed: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
<<<<<<< HEAD

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
=======
>>>>>>> 093575f (p3k dll)
}
