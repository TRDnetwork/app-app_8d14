import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ShiftBoard from '../src/components/ShiftBoard.vue'
import { createClient } from '@supabase/supabase-js'

// Mock Supabase
vi.mock('@supabase/supabase-js', () => {
  const mockSupabase = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnThis(),
    then: vi.fn()
  }
  return {
    createClient: vi.fn(() => mockSupabase)
  }
})

describe('ShiftBoard Component', () => {
  it('renders shift cards with correct details', async () => {
    const wrapper = mount(ShiftBoard)
    const shifts = wrapper.findAll('.shift-card')
    expect(shifts.length).toBeGreaterThan(0)
    expect(shifts[0].text()).toContain('Server')
    expect(shifts[0].text()).toContain('18:00 - 22:00')
  })

  it('handles drag and drop shift reassignment', async () => {
    const wrapper = mount(ShiftBoard)
    const shiftCard = wrapper.find('.shift-card')
    const targetSlot = wrapper.find('.time-slot')
    
    await shiftCard.trigger('dragstart')
    await targetSlot.trigger('drop')
    
    expect(createClient().from).toHaveBeenCalledWith('app_8d14_shifts')
    expect(createClient().update).toHaveBeenCalled()
  })

  it('shows real-time updates when new shift is added', async () => {
    const wrapper = mount(ShiftBoard)
    const initialShifts = wrapper.findAll('.shift-card').length
    
    // Simulate realtime update
    const newShift = { id: 'new-123', role: 'Host', start_time: '2025-04-15T19:00:00', end_time: '2025-04-15T23:00:00' }
    wrapper.vm.$emit('shift-created', newShift)
    await wrapper.vm.$nextTick()
    
    const updatedShifts = wrapper.findAll('.shift-card')
    expect(updatedShifts.length).toBe(initialShifts + 1)
  })

  it('prevents unauthorized shift swaps', async () => {
    const wrapper = mount(ShiftBoard, {
      props: { currentUserRole: 'staff' }
    })
    
    const swapButton = wrapper.find('[data-test="swap-request"]')
    await swapButton.trigger('click')
    
    expect(createClient().from).toHaveBeenCalledWith('app_8d14_shift_swaps')
    expect(createClient().insert).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'pending_approval'
      })
    )
  })

  it('displays shift details in both English and Spanish', async () => {
    const wrapper = mount(ShiftBoard, {
      props: { language: 'es' }
    })
    
    expect(wrapper.text()).toContain('Turno')
    expect(wrapper.text()).toContain('Rol')
    expect(wrapper.text()).toContain('Hora de inicio')
  })
})