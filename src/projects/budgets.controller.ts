import { ApiTags, ApiBody } from '@nestjs/swagger';
import { Controller, Post, Body, Get, Param, Delete, Put, Query, ParseIntPipe } from '@nestjs/common';
import { BudgetsService } from './budgets.service';
import { BudgetDto } from './dto/budget.dto';
import { NoteDto } from './dto/note.dto';
import { NoteUpdateDto } from './dto/noteUpdate.dto';
import { AmountDto } from './dto/amount.dto';
import { PaginationDto } from './dto/pagination.dto';

@ApiTags('Budgets')
@Controller('budgets')
export class BudgetsController {
  constructor(private readonly svc: BudgetsService) {}

  // ---------- Budgets ----------
  @Post()
  create(@Body() dto: BudgetDto) {
    return this.svc.createBudget(dto);
  }

  @Put(':id')
  updateBudget(
    @Param('id') id: string,
    @Query() dto: BudgetDto,
  ) {
    return this.svc.updateBudget(id, dto);
  }

  @Get()
  list(@Query() query: PaginationDto) {
    return this.svc.listBudgets(query.page, query.limit);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.svc.getBudget(id);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.svc.deleteBudget(id);
  }

  // ---------- Notes ----------
  @Post(':id/notes')
  @ApiBody({ type: NoteDto })
  addNote(@Param('id') id: string, @Body() dto: NoteDto) {
    return this.svc.addNote(id, dto);
  }


  @Get(':id/notes/history')
  getNotesHistory(
    @Param('id') id: string,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
    @Query('sortBy') sortBy: 'timestamp' | 'value' = 'timestamp',
    @Query('order') order: 'asc' | 'desc' = 'desc',
  ) {
    return this.svc.getNotesHistory(
      id,
      parseInt(page, 10),
      parseInt(limit, 10),
      sortBy,
      order
    );
  }


  @Get(':id/notes/:noteId')
  getNote(
    @Param('id') budgetId: string,
    @Param('noteId') noteId: string,
  ) {
    return this.svc.getNote(budgetId, noteId);
  }

  @Put(':id/notes/:noteId')
  updateNote(
    @Param('id') id: string,
    @Param('noteId') noteId: string,
    @Body() dto: NoteUpdateDto,
  ) {
    return this.svc.updateNote(id, noteId, dto);
  }

  @Delete(':id/notes/:noteId')
  deleteNote(@Param('id') id: string, @Param('noteId') noteId: string) {
    return this.svc.deleteNote(id, noteId);
  }

  @Get(':id/notes')
  getNotes(@Param('id') id: string, @Query() query: PaginationDto) {
    return this.svc.getNotes(id, query.page, query.limit);
  }

  // ---------- Transactions ----------
  @Post(':id/transactions')
  @ApiBody({ type: AmountDto })
  createTransaction(@Param('id') id: string, @Body() dto: AmountDto) {
    return this.svc.createTransaction(id, dto);
  }

  @Get(':id/transactions')
  getTransactions(@Param('id') id: string, @Query() query: PaginationDto) {
    return this.svc.getTransactions(id, query.page, query.limit);
  }
}
