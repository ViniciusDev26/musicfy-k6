using MusicfyGrpcServer.Services;
using Grpc.AspNetCore.Server.Reflection;

var builder = WebApplication.CreateBuilder(args);

// Get port from environment variable or use default
var port = Environment.GetEnvironmentVariable("GRPC_PORT") ?? "9090";
builder.WebHost.ConfigureKestrel(options =>
{
    options.ListenAnyIP(int.Parse(port), listenOptions =>
    {
        listenOptions.Protocols = Microsoft.AspNetCore.Server.Kestrel.Core.HttpProtocols.Http2;
    });
});

// Add gRPC services
builder.Services.AddGrpc();
builder.Services.AddGrpcReflection();

var app = builder.Build();

// Map gRPC services
app.MapGrpcService<UserServiceImpl>();
app.MapGrpcService<MusicServiceImpl>();
app.MapGrpcService<PlaylistServiceImpl>();

// Enable gRPC reflection for tools like grpcurl
app.MapGrpcReflectionService();

app.MapGet("/", () => "Musicfy gRPC Server is running. Use a gRPC client to communicate with this server.");

Console.WriteLine($"✓ Musicfy gRPC Server started on port {port}");
Console.WriteLine("Services available:");
Console.WriteLine("  - UserService");
Console.WriteLine("  - MusicService");
Console.WriteLine("  - PlaylistService");
Console.WriteLine();
Console.WriteLine("Press Ctrl+C to shutdown");

app.Run();
