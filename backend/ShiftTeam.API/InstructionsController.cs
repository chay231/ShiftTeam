using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShiftTeam.Api.Data;
using ShiftTeam.API.Models;

namespace ShiftTeam.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class InstructionsController : ControllerBase
{
    private readonly AppDbContext _context;

    public InstructionsController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<object>>> GetAllInstructions()
    {
        var instructions = await _context.Instructions
            .Select(i => new
            {
                i.Id,
                i.Title,
                i.CarModel,
                i.Model3dUrl
            })
            .ToListAsync();

        return Ok(instructions);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Instruction>> GetInstruction(int id)
    {
        var instruction = await _context.Instructions
            .Include(i => i.Steps.OrderBy(s => s.StepNumber)) 
            .FirstOrDefaultAsync(i => i.Id == id);

        if (instruction == null)
        {
            return NotFound(new { message = $"Инструкция с ID {id} не найдена" });
        }

        return Ok(instruction);
    }
}