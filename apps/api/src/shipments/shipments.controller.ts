import { Body, Controller, Param, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ShipmentsService, SimulateCourierDto } from './shipments.service';

@Controller('shipments')
export class ShipmentsController {
  constructor(private readonly shipmentsService: ShipmentsService) {}

  @UseGuards(JwtAuthGuard)
  @Patch(':id/simulate')
  simulate(@Param('id') id: string, @Body() dto: SimulateCourierDto) {
    return this.shipmentsService.simulateCourierUpdate(id, dto);
  }
}
