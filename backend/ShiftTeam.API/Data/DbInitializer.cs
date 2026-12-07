using ShiftTeam.Api.Models;

namespace ShiftTeam.Api.Data;

public static class DbInitializer
{
    public static void Seed(AppDbContext context)
    {
        // Проверяем: если в таблице Instructions уже есть хотя бы одна запись — ничего не делаем
        if (context.Instructions.Any())
        {
            return;
        }

        // Создаем вашу эталонную инструкцию для нулевой версии (MVP)
        var demoInstruction = new Instruction
        {
            Title = "Замена свечей зажигания",
            CarModel = "Lada Vesta 1.6 (2015–2022)",
            Model3dUrl = "/models/engine_block.glb",
            Steps = new List<InstructionStep>
            {
                new()
                {
                    StepNumber = 1,
                    Title = "Снятие декоративного кожуха двигателя",
                    Description = "Аккуратно потяните пластиковую защитную крышку двигателя строго вверх, чтобы отсоединить её от четырех резиновых фиксаторов.",
                    Image2dUrl = "/images/step1.jpg"
                },
                new()
                {
                    StepNumber = 2,
                    Title = "Отключение и снятие катушек зажигания",
                    Description = "Нажмите на пластиковый фиксатор разъема и снимите колодку проводов. Затем ключом на 10 открутите болт крепления катушки и потяните её вверх.",
                    Image2dUrl = "/images/step2.jpg"
                },
                new()
                {
                    StepNumber = 3,
                    Title = "Выкручивание старых свечей",
                    Description = "Очистите свечной колодец от пыли, опустите туда свечной ключ на 16 с магнитной головкой и выкрутите старую свечу против часовой стрелки.",
                    Image2dUrl = "/images/step3.jpg"
                },
                new()
                {
                    StepNumber = 4,
                    Title = "Установка новых свечей и сборка",
                    Description = "Аккуратно опустите новую свечу в колодец (не бросайте её, чтобы не сбить зазор). Закрутите от руки до упора, затем дотяните ключом на 1/2 оборота и верните катушку на место.",
                    Image2dUrl = "/images/step4.jpg"
                }
            }
        };

        // Добавляем инструкцию вместе со всеми шагами в контекст и сохраняем в PostgreSQL
        context.Instructions.Add(demoInstruction);
        context.SaveChanges();
    }
}
