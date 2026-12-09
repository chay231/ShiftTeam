FROM https://microsoft.com AS build
WORKDIR /src
COPY . .
RUN dotnet publish -c Release -o /app/publish

FROM https://microsoft.com
WORKDIR /app
COPY --from=build /app/publish .
COPY wwwroot ./wwwroot
EXPOSE 8080
ENTRYPOINT ["dotnet", "ShiftTeam.API.dll"]
