using Microsoft.EntityFrameworkCore;
using ShiftTeam.Api.Data;
using ShiftTeam.API.Models;

namespace ShiftTeam.API.Data;

public static class DbInitializer
{
    public static void Seed(AppDbContext context)
    {
        if (context.Instructions.Any())
        {
            var existing = context.Instructions
                .Include(i => i.Steps)
                .FirstOrDefault(i => i.Id == 1);
            var changed = false;

            if (existing != null)
            {
                if (existing.Model3dUrl == "/models/VAZ_2107_Engine_15L.glb")
                {
                    existing.Model3dUrl = "/models/engine_vaz2107.glb";
                    changed = true;
                }

                var step4 = existing.Steps.FirstOrDefault(s => s.StepNumber == 4);
                if (step4 != null && step4.Description.Contains("строго соосно со свечой"))
                {
                    step4.Description = step4.Description.Replace("строго соосно со свечой", "ровно по оси свечи");
                    changed = true;
                }

                if (changed)
                {
                    context.SaveChanges();
                }
            }

            return;
        }

        var demoInstruction = new Instruction
        {
            Title = "Замена свечей зажигания",
            CarModel = "ВАЗ-2107 1.5L (1982-2012)",
            Model3dUrl = "/models/engine_vaz2107.glb",
            Steps = new List<InstructionStep>
            {
                new()
                {
                    StepNumber = 1,
                    Title = "Подготовка двигателя и безопасность",
                    Description = "Заглушите двигатель и дайте ему остыть до теплого состояния (на горячем моторе легко сорвать резьбу в головке блока). Откройте капот, зафиксируйте упор и при необходимости снимите минусовую клемму с АКБ.",
                    Image2dUrl = "/images/step1.jpg"
                },
                new()
                {
                    StepNumber = 2,
                    Title = "Снятие высоковольтного провода",
                    Description = "Найдите свечи на правой стороне блока цилиндров. Возьмитесь строго за резиновый колпачок провода первого цилиндра и снимите его, слегка покачивая. Меняйте свечи по одной, чтобы не перепутать порядок цилиндров (1-3-4-2).",
                    Image2dUrl = "/images/step2.jpg"
                },
                new()
                {
                    StepNumber = 3,
                    Title = "Очистка свечного колодца",
                    Description = "Перед выкручиванием обязательно удалите пыль, песок и масляный нагар вокруг свечи с помощью кисточки, ветоши или сжатого воздуха, чтобы мусор не попал внутрь цилиндра.",
                    Image2dUrl = "/images/step3.jpg"
                },
                new()
                {
                    StepNumber = 4,
                    Title = "Выкручивание старой свечи",
                    Description = "Наденьте свечной ключ на 21 ровно по оси свечи без перекосов, чтобы не расколоть керамический изолятор. Сорвите свечу против часовой стрелки, полностью выкрутите и извлеките её.",
                    Image2dUrl = "/images/step4.jpg"
                },
                new()
                {
                    StepNumber = 5,
                    Title = "Установка новой свечи от руки",
                    Description = "Проверьте зазор новой свечи (0,7–0,8 мм для карбюратора или 1,0–1,13 мм для инжектора). Вставьте свечу в резиновый держатель ключа, аккуратно опустите в колодец и закрутите строго вручную до упора.",
                    Image2dUrl = "/images/step5_install.jpg"
                },
                new()
                {
                    StepNumber = 6,
                    Title = "Затяжка и подключение провода",
                    Description = "Вставьте вороток в ключ и дотяните свечу на 1/2–2/3 оборота для обжатия уплотнительного кольца. Наденьте высоковольтный провод до легкого щелчка и повторите шаги 2–6 для остальных трех цилиндров.",
                    Image2dUrl = "/images/step6_finish.jpg"
                }
            }
        };

        context.Instructions.Add(demoInstruction);
        context.SaveChanges();
    }
}
