using Grpc.Core;
using Api.Grpc;
using Google.Protobuf.WellKnownTypes;

namespace MusicfyGrpcServer.Services;

public class UserServiceImpl : UserService.UserServiceBase
{
    private static readonly Dictionary<int, UserData> Users = new();
    private static int _currentId = 1;

    static UserServiceImpl()
    {
        // Initialize with sample data
        CreateSampleUser("João Silva", new DateTime(1990, 1, 15), "joao@example.com");
        CreateSampleUser("Maria Santos", new DateTime(1985, 5, 20), "maria@example.com");
        CreateSampleUser("Pedro Costa", new DateTime(1995, 8, 10), "pedro@example.com");
    }

    private static void CreateSampleUser(string name, DateTime birthDate, string email)
    {
        var user = new UserData
        {
            Id = _currentId++,
            Name = name,
            BirthDate = birthDate,
            Email = email
        };
        Users[user.Id] = user;
    }

    public override Task<GetUsersResponse> GetUsers(GetUsersRequest request, ServerCallContext context)
    {
        var page = request.HasPage ? request.Page : 1;
        var pageSize = request.HasPageSize ? request.PageSize : 10;

        var allUsers = Users.Values.ToList();
        var totalCount = allUsers.Count;
        var totalPages = (int)Math.Ceiling((double)totalCount / pageSize);

        var startIndex = (page - 1) * pageSize;
        var endIndex = Math.Min(startIndex + pageSize, totalCount);

        var response = new GetUsersResponse
        {
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalPages
        };

        if (startIndex < totalCount)
        {
            var pageUsers = allUsers.Skip(startIndex).Take(pageSize);
            foreach (var user in pageUsers)
            {
                response.Users.Add(BuildUserResponse(user));
            }
        }

        return Task.FromResult(response);
    }

    public override Task<UserResponse> CreateUser(CreateUserRequest request, ServerCallContext context)
    {
        var userId = _currentId++;
        var birthDate = request.BirthDate.ToDateTime();

        var user = new UserData
        {
            Id = userId,
            Name = request.Name,
            BirthDate = birthDate,
            Email = request.Email
        };

        Users[userId] = user;

        return Task.FromResult(BuildUserResponse(user));
    }

    private static UserResponse BuildUserResponse(UserData user)
    {
        var age = CalculateAge(user.BirthDate);

        return new UserResponse
        {
            Id = user.Id,
            Name = user.Name,
            BirthDate = Timestamp.FromDateTime(DateTime.SpecifyKind(user.BirthDate, DateTimeKind.Utc)),
            Email = user.Email,
            Age = age
        };
    }

    private static int CalculateAge(DateTime birthDate)
    {
        var today = DateTime.Today;
        var age = today.Year - birthDate.Year;
        if (birthDate.Date > today.AddYears(-age)) age--;
        return age;
    }

    private class UserData
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public DateTime BirthDate { get; set; }
        public string Email { get; set; } = string.Empty;
    }
}
