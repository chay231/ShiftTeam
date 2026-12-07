using Microsoft.AspNetCore.Mvc;
using ShiftTeam.Api.Models; // Проверьте регистр (Api или API)

namespace ShiftTeam.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class InstructionsController : ControllerBase
{
    // Этот метод сработает, когда фронтенд сделает запрос GET /api/instructions/1
    [HttpGet("{id}")]
    public ActionResult<Instruction> GetInstruction(int id)
    {
        // Временные тестовые данные (заглушка), чтобы фронтенд мог начать верстку
        var mockInstruction = new Instruction
        {
            Id = id,
            Title = "Замена свечей зажигания",
            CarModel = "Lada Vesta 1.6",
            Model3dUrl = "/models/engine_block.glb",
            Steps = new List<InstructionStep>
            {
                new()
                {
                    Id = 1,
                    StepNumber = 1,
                    Title = "Снятие защитного кожуха",
                    Description = "Потяните пластиковую крышку двигателя вверх, чтобы отсоединить ее от четырех резиновых фиксаторов.",
                    Image2dUrl = "/images/step1.jpg",
                    InstructionId = id
                },
                new()
                {
                    Id = 2,
                    StepNumber = 2,
                    Title = "Отключение катушек зажигания",
                    Description = "Нажмите на фиксатор разъема и аккуратно снимите клемму с катушки.",
                    Image2dUrl = "/images/step2.jpg",
                    InstructionId = id
                }
            }
        };

        return Ok(mockInstruction);
    }
}
