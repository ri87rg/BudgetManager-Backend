import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BudgetDto } from './dto/budget.dto';
import { NoteDto } from './dto/note.dto';
import { NoteUpdateDto } from './dto/noteUpdate.dto';
import { AmountDto } from './dto/amount.dto';

@Injectable()
export class BudgetsService {
  constructor(private prisma: PrismaService) {}

  // ---------------- Budgets ----------------
  async createBudget(dto: BudgetDto) {
    return this.prisma.budgets.create({
      data: { name: dto.name },
    });
  }

  async updateBudget(budget_id: string, dto: BudgetDto) {
    const budget = await this.getBudget(budget_id);
    return this.prisma.budgets.update({
      where: { id: budget_id },
      data: {
        name: dto.name ?? budget.name,
      },
    });
  }

  async listBudgets(page = 1, limit = 10) {
    const total = await this.prisma.budgets.count();
    const budgets = await this.prisma.budgets.findMany({
      skip: (page - 1) * limit,
      take: limit,
      include: { notes: true, transactions: true },
    });

    const data = budgets.map((budget) => {
      const notesValue = budget.notes.reduce(
        (sum, note) => sum + note.denomination * note.quantity,
        0,
      );
      return {
        ...budget,
        total_value: notesValue + (budget.adjustments_total ?? 0),
      };
    });

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data,
    };
  }

  async getBudget(budget_id: string) {
    const budget = await this.prisma.budgets.findUnique({
      where: { id: budget_id },
      include: { notes: true, transactions: true },
    });
    if (!budget) throw new NotFoundException('Budget not found');

    const notesValue = budget.notes.reduce(
      (sum, note) => sum + note.denomination * note.quantity,
      0,
    );

    return {
      ...budget,
      total_value: notesValue + (budget.adjustments_total ?? 0),
    };
  }

  async deleteBudget(budget_id: string) {
    await this.getBudget(budget_id);
    await this.prisma.budgets.delete({ where: { id: budget_id } });
    return this.listBudgets();
  }

  // ---------------- Notes ----------------
  async addNote(budget_id: string, dto: NoteDto) {
    await this.getBudget(budget_id);

    const existing = await this.prisma.notes.findFirst({
      where: { budget_id, denomination: dto.denomination },
    });

    if (existing) {
      await this.prisma.notes.update({
        where: { id: existing.id },
        data: {
          quantity: existing.quantity + dto.quantity,
          title: dto.title ?? existing.title,
          description: dto.description ?? existing.description,
        },
      });
    } else {
      await this.prisma.notes.create({
        data: {
          budget_id,
          denomination: dto.denomination,
          quantity: dto.quantity,
          title: dto.title,
          description: dto.description,
        },
      });
    }

    await this.prisma.notes_history.create({
      data: {
        budget_id,
        denomination: dto.denomination,
        quantity: dto.quantity,
        action: 'added',
        title: dto.title,
        description: dto.description,
      },
    });

    return this.getBudget(budget_id);
  }

  async getNote(budget_id: string, note_id: string) {
    await this.getBudget(budget_id);

    const note = await this.prisma.notes.findFirst({
      where: { id: note_id, budget_id },
    });

    if (!note) throw new NotFoundException('Note not found');

    return note;
  }

  async updateNote(budget_id: string, note_id: string, dto: NoteUpdateDto) {
    await this.getBudget(budget_id);

    const note = await this.prisma.notes.findFirst({
      where: { id: note_id, budget_id },
    });
    if (!note) throw new NotFoundException('Note not found');

    const updated = await this.prisma.notes.update({
      where: { id: note.id },
      data: {
        quantity: dto.quantity ?? note.quantity,
        title: dto.title ?? note.title,
        description: dto.description ?? note.description,
      },
    });

    await this.prisma.notes_history.create({
      data: {
        budget_id,
        denomination: updated.denomination,
        quantity: dto.quantity ?? updated.quantity,
        action: 'updated',
        title: updated.title,
        description: updated.description,
      },
    });

    return updated;
  }

  async deleteNote(budget_id: string, note_id: string) {
    await this.getBudget(budget_id);

    const existing = await this.prisma.notes.findFirst({
      where: { id: note_id, budget_id },
    });
    if (!existing) throw new NotFoundException('Note not found');

    await this.prisma.notes.delete({ where: { id: existing.id } });

    await this.prisma.notes_history.create({
      data: {
        budget_id,
        denomination: existing.denomination,
        quantity: existing.quantity,
        action: 'deleted',
        title: existing.title,
        description: existing.description,
      },
    });

    return { message: 'Note deleted successfully' };
  }

  async getNotes(budget_id: string, page = 1, limit = 10) {
    await this.getBudget(budget_id);
    const total = await this.prisma.notes.count({ where: { budget_id } });
    const notes = await this.prisma.notes.findMany({
      where: { budget_id },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: notes,
    };
  }

  async getNotesHistory(
    budget_id: string,
    page = 1,
    limit = 10,
    sortBy: 'timestamp' | 'value' = 'timestamp',
    order: 'asc' | 'desc' = 'desc',
  ) {
    await this.getBudget(budget_id);

    let notes_history;

    if (sortBy === 'value') {
      // Fetch all and sort by denomination * quantity
      notes_history = await this.prisma.notes_history.findMany({
        where: { budget_id },
      });

      notes_history.sort((a, b) => {
        const aValue = a.denomination * a.quantity;
        const bValue = b.denomination * b.quantity;
        return order === 'asc' ? aValue - bValue : bValue - aValue;
      });

      // Slice for pagination
      const total = notes_history.length;
      const paged = notes_history.slice((page - 1) * limit, page * limit);
      return {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        data: paged,
      };
    } else {
      // Sort by timestamp in DB (efficient)
      const total = await this.prisma.notes_history.count({ where: { budget_id } });
      notes_history = await this.prisma.notes_history.findMany({
        where: { budget_id },
        orderBy: { timestamp: order },
        skip: (page - 1) * limit,
        take: limit,
      });

      return {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        data: notes_history,
      };
    }
  }

  // ---------------- Transactions ----------------
  async createTransaction(budget_id: string, dto: AmountDto) {
    await this.getBudget(budget_id);

    if (dto.transaction_type === 'deposit') {
      await this.prisma.budgets.update({
        where: { id: budget_id },
        data: { adjustments_total: { increment: dto.amount } },
      });
    } else {
      await this.prisma.budgets.update({
        where: { id: budget_id },
        data: { adjustments_total: { decrement: dto.amount } },
      });
    }

    return this.prisma.transactions.create({
      data: {
        budget_id,
        amount: dto.amount,
        transaction_type: dto.transaction_type,
        title: dto.title,
        description: dto.description,
      },
    });
  }

  async getTransactions(budget_id: string, page = 1, limit = 10) {
    await this.getBudget(budget_id);
    const total = await this.prisma.transactions.count({ where: { budget_id } });
    const transactions = await this.prisma.transactions.findMany({
      where: { budget_id },
      orderBy: { timestamp: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: transactions,
    };
  }
}
